#!/bin/bash
set -e

# 检查参数
if [ "$#" -lt 1 ] || [ "$#" -gt 2 ]; then
    echo "Usage: $0 <SERVER_HOST[,HOST2,...]> [OUTPUT_DIR]"
    echo "  SERVER_HOST: IPv4, IPv6, or DNS hostname (comma-separated for multi-SAN)"
    echo "  OUTPUT_DIR: Directory to save certificates (default: current directory)"
    exit 1
fi

RAW_HOSTS="$1"
OUTPUT_DIR="${2:-$(pwd)}"

is_ipv4() {
    local ip="$1"
    [[ "$ip" =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]] || return 1
    local IFS='.'
    local -a octets
    read -r -a octets <<< "$ip"
    [ "${#octets[@]}" -eq 4 ] || return 1
    local o
    for o in "${octets[@]}"; do
        if [[ "$o" =~ ^0[0-9]+$ ]] || [ "$o" -gt 255 ]; then
            return 1
        fi
    done
    return 0
}

is_ipv6() {
    local ip="$1"
    [[ "$ip" == *:* ]] || return 1
    [[ "$ip" =~ ^[0-9A-Fa-f:.]+$ ]] || return 1
    [[ "$ip" != *:::* ]] || return 1
    # Reject single leading/trailing colon (e.g. :1 or 1:), allow ::
    if [[ "$ip" == :* && "$ip" != ::* ]]; then
        return 1
    fi
    if [[ "$ip" == *: && "$ip" != *:: ]]; then
        return 1
    fi
    return 0
}

is_dns_name() {
    local name="$1"
    [ "${#name}" -ge 1 ] && [ "${#name}" -le 253 ] || return 1
    # Allow optional wildcard prefix "*.example.com"
    if [[ "$name" == \*.* ]]; then
        name="${name#*.}"
        [[ "$name" == *.* ]] || return 1
    fi
    [[ "$name" =~ ^[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*$ ]] || return 1
    # Reject all-numeric last label (prevents misclassifying malformed IPv4 as DNS)
    local tld="${name##*.}"
    [[ ! "$tld" =~ ^[0-9]+$ ]] || return 1
    return 0
}

SAN_LIST=""
PRIMARY_CN=""
SEEN_SAN=","
if [[ "$RAW_HOSTS" == *, ]]; then
    echo "Error: Empty host entry in '$RAW_HOSTS'." >&2
    exit 1
fi
IFS=',' read -r -a HOST_ITEMS <<< "$RAW_HOSTS"
for raw in "${HOST_ITEMS[@]}"; do
    # Strip surrounding whitespace and optional IPv6 brackets
    host="${raw#"${raw%%[![:space:]]*}"}"
    host="${host%"${host##*[![:space:]]}"}"
    if [[ "$host" == \[*\] ]]; then
        host="${host#\[}"
        host="${host%\]}"
    fi
    if [ -z "$host" ]; then
        echo "Error: Empty host entry in '$RAW_HOSTS'." >&2
        exit 1
    fi

    san_entry=""
    if is_ipv4 "$host" || is_ipv6 "$host"; then
        san_entry="IP:$host"
    elif is_dns_name "$host"; then
        san_entry="DNS:$host"
    else
        echo "Error: Invalid IP address or DNS hostname '$host'." >&2
        exit 1
    fi

    # Keep room for the " Root CA" suffix inside the 64-byte X.509 CN limit.
    if [ -z "$PRIMARY_CN" ] && [ "${#host}" -le 56 ]; then
        PRIMARY_CN="$host"
    fi
    if [[ "$SEEN_SAN" != *",$san_entry,"* ]]; then
        SEEN_SAN="${SEEN_SAN}${san_entry},"
        SAN_LIST="${SAN_LIST:+${SAN_LIST},}${san_entry}"
    fi
done

if [ -z "$SAN_LIST" ]; then
    echo "Error: At least one valid IP address or DNS hostname is required." >&2
    exit 1
fi
if [ -z "$PRIMARY_CN" ]; then
    PRIMARY_CN="CrossDesk Server"
fi

# 确保输出目录存在
mkdir -p "$OUTPUT_DIR"

# 切换到输出目录
cd "$OUTPUT_DIR"
OUTPUT_DIR="$(pwd)"
# Git for Windows otherwise converts the OpenSSL subject into a drive path.
if [[ -n "${MSYSTEM:-}" ]]; then
    export MSYS2_ARG_CONV_EXCL="${MSYS2_ARG_CONV_EXCL:+$MSYS2_ARG_CONV_EXCL;}/C="
fi

# 文件名（使用完整路径）
ROOT_KEY="$OUTPUT_DIR/api.crossdesk.cn_root.key"
ROOT_CERT="$OUTPUT_DIR/api.crossdesk.cn_root.crt"
SERVER_KEY="$OUTPUT_DIR/api.crossdesk.cn.key"
SERVER_CSR="$OUTPUT_DIR/api.crossdesk.cn.csr"
SERVER_CERT="$OUTPUT_DIR/api.crossdesk.cn_bundle.crt"
FULLCHAIN_CERT="$OUTPUT_DIR/api.crossdesk.cn_fullchain.crt"
SAN_CONF="$OUTPUT_DIR/san.cnf"

# 证书主题
SUBJ="/C=CN/ST=Zhejiang/L=Hangzhou/O=CrossDesk/OU=CrossDesk/CN=$PRIMARY_CN"

# 1. 生成根证书
echo "Generating root private key..."
openssl genrsa -out "$ROOT_KEY" 4096

echo "Generating self-signed root certificate..."
openssl req -x509 -new -nodes -key "$ROOT_KEY" -sha256 -days 3650 -out "$ROOT_CERT" \
  -subj "$SUBJ Root CA" -addext "basicConstraints=critical,CA:TRUE" \
  -addext "keyUsage=critical,keyCertSign,cRLSign" -addext "subjectKeyIdentifier=hash"

# 2. 生成服务器私钥
echo "Generating server private key..."
openssl genrsa -out "$SERVER_KEY" 2048

# 3. 生成服务器 CSR
echo "Generating server CSR..."
openssl req -new -key "$SERVER_KEY" -out "$SERVER_CSR" -subj "$SUBJ"

# 4. 生成临时 OpenSSL 配置文件，加入 SAN
cat > "$SAN_CONF" <<EOL
[ req ]
default_bits = 2048
distinguished_name = req_distinguished_name
req_extensions = req_ext
prompt = no

[ req_distinguished_name ]
C = CN
ST = Zhejiang
L = Hangzhou
O = CrossDesk
OU = CrossDesk
CN = $PRIMARY_CN

[ req_ext ]
basicConstraints = critical,CA:FALSE
subjectKeyIdentifier = hash
authorityKeyIdentifier = keyid:always
keyUsage = critical,digitalSignature,keyEncipherment
extendedKeyUsage = serverAuth
subjectAltName = $SAN_LIST
EOL

# 5. 用根证书签发服务器证书（包含 SAN）
echo "Signing server certificate with root certificate (SAN: $SAN_LIST)..."
openssl x509 -req -in "$SERVER_CSR" -CA "$ROOT_CERT" -CAkey "$ROOT_KEY" -CAcreateserial \
  -out "$SERVER_CERT" -days 825 -sha256 -extfile "$SAN_CONF" -extensions req_ext

# 6. 生成完整链证书并更新 bundle.crt（包含服务器证书和根证书）
cat "$SERVER_CERT" "$ROOT_CERT" > "$FULLCHAIN_CERT"
# 将完整证书链写入 bundle.crt，这样服务器可以使用完整的证书链
cp "$FULLCHAIN_CERT" "$SERVER_CERT"

# 7. 清理中间文件
rm -f "$ROOT_CERT.srl" "$SAN_CONF" "$ROOT_KEY" "$SERVER_CSR" "$FULLCHAIN_CERT"

echo "Generation complete. Certificates saved to: $OUTPUT_DIR"
echo "  SAN: $SAN_LIST"
echo "  Client root certificate: $ROOT_CERT"
echo "  Server private key: $SERVER_KEY"
echo "  Server certificate: $SERVER_CERT"
