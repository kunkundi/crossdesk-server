#!/bin/bash
set -eu

: "${EXTERNAL_IP:?Set EXTERNAL_IP before starting CrossDesk}"

CERT_DIR="/var/lib/crossdesk/certs"
COTURN_LOG_DIR="/var/log/crossdesk/coturn"
CERT_KEY="$CERT_DIR/api.crossdesk.cn.key"
CERT_BUNDLE="$CERT_DIR/api.crossdesk.cn_bundle.crt"
CERT_ROOT="$CERT_DIR/api.crossdesk.cn_root.crt"

mkdir -p "$CERT_DIR" /var/lib/crossdesk/db
# Coturn drops to nobody:nogroup in the pinned Debian image.
if [ -L "$COTURN_LOG_DIR" ]; then
  echo "Error: Coturn log directory must not be a symbolic link." >&2
  exit 1
fi
mkdir -p "$COTURN_LOG_DIR"
chown 65534:65534 "$COTURN_LOG_DIR"
chmod 750 "$COTURN_LOG_DIR"

# A custom certificate pair does not require a local root. Never replace
# existing trust material if a file is missing or a mount is incomplete.
if [[ ! -e "$CERT_KEY" && ! -L "$CERT_KEY" &&
      ! -e "$CERT_BUNDLE" && ! -L "$CERT_BUNDLE" &&
      ! -e "$CERT_ROOT" && ! -L "$CERT_ROOT" ]]; then
  # A failed generator must not leave a partial pair in the shared directory.
  staging=$(mktemp -d "$CERT_DIR/.init.XXXXXXXX")
  trap 'rm -rf "$staging"' EXIT
  echo "Generating TLS certificates for $CERT_DIR"
  /docker/generate_certs.sh "$EXTERNAL_IP" "$staging" >/dev/null
  mv "$staging/${CERT_KEY##*/}" "$staging/${CERT_BUNDLE##*/}" \
     "$staging/${CERT_ROOT##*/}" "$CERT_DIR/"
fi

if [[ ! -f "$CERT_KEY" || ! -s "$CERT_KEY" || ! -f "$CERT_BUNDLE" || ! -s "$CERT_BUNDLE" ]]; then
  echo "Error: Restore the complete, non-empty TLS key and certificate chain in $CERT_DIR." >&2
  exit 1
fi
cert_public=$(openssl x509 -in "$CERT_BUNDLE" -noout -pubkey)
key_public=$(openssl pkey -in "$CERT_KEY" -passin pass: -pubout)
if [ "$cert_public" != "$key_public" ]; then
  echo "Error: TLS certificate and private key do not match." >&2
  exit 1
fi
echo "CrossDesk directories and TLS certificate are ready."
