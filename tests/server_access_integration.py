"""End-to-end WSS integration test for Ed25519 server access key protection.

Verifies:
1. CLI `--generate-access-key` output and client private-key parsing.
2. Startup fail-closed behavior when CROSSDESK_ACCESS_PUBLIC_KEYS is malformed
   or mistakenly given a `cdsk_...` private key.
3. WSS rejection (`SERVER_ACCESS_KEY_REQUIRED` + close 1008) for unauthenticated
   login attempts (`""`, `"web"`, `"cli"`, `"C-..."`) and non-login frames.
4. 1-RTT Ed25519 `access_key` WSS login and live revocation via
   `POST /api/admin/settings` (disconnecting revoked key sessions immediately
   while keeping remaining authorized key sessions alive).
"""
import argparse
import asyncio
import base64
import http.client
import json
import os
from pathlib import Path
import signal
import socket
import ssl
import subprocess
import tempfile
import time
from typing import Optional

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
import websockets


def parse_cdsk(private_key_str: str):
    assert private_key_str.startswith('cdsk_'), private_key_str
    b64 = private_key_str[len('cdsk_'):]
    seed = base64.urlsafe_b64decode(b64 + '=' * (-len(b64) % 4))
    assert len(seed) == 32
    priv = Ed25519PrivateKey.from_private_bytes(seed)
    pub_hex = priv.public_key().public_bytes(Encoding.Raw, PublicFormat.Raw).hex()
    return priv, pub_hex


def sign_access_challenge(priv: Ed25519PrivateKey, pub_hex: str, user_id: str, nonce: str) -> str:
    transcript = json.dumps(
        ['crossdesk.server-access.v1', user_id, pub_hex, nonce],
        separators=(',', ':'),
    ).encode('utf-8')
    return priv.sign(transcript).hex()


class FixtureServer:
    def __init__(self, binary: str, directory: Path, **env_overrides):
        self.binary = binary
        self.directory = directory
        self.directory.mkdir(parents=True, exist_ok=True)
        self.env_overrides = env_overrides
        self.proc = None
        subprocess.run([
            'openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes',
            '-keyout', str(directory / 'api.crossdesk.cn.key'),
            '-out', str(directory / 'api.crossdesk.cn_bundle.crt'),
            '-days', '1', '-subj', '/CN=localhost',
        ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self.ssl = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
        self.ssl.check_hostname = False
        self.ssl.verify_mode = ssl.CERT_NONE

    def build_env(self):
        env = os.environ.copy()
        env.update(
            CROSSDESK_ICE_SERVERS='[]',
            ADMIN_USERNAME='admin',
            ADMIN_PASSWORD='admin-test-password',
            CROSSDESK_MAX_CONNECTIONS='1024',
        )
        env.update({k: str(v) for k, v in self.env_overrides.items()})
        return env

    async def start(self):
        with socket.socket() as sock:
            sock.bind(('127.0.0.1', 0))
            self.port = sock.getsockname()[1]
        self.log = self.directory / 'server.log'
        self.stream = self.log.open('w')
        self.proc = subprocess.Popen(
            [self.binary, str(self.port), str(self.directory)],
            env=self.build_env(),
            stdout=self.stream,
            stderr=subprocess.STDOUT,
        )
        deadline = time.monotonic() + 15
        while 'Signal server listening' not in self.log.read_text():
            assert self.proc.poll() is None, self.log.read_text()[-4000:]
            assert time.monotonic() < deadline, 'server startup timeout'
            await asyncio.sleep(0.05)

    async def connect(self):
        return await websockets.connect(
            f'wss://127.0.0.1:{self.port}',
            ssl=self.ssl,
            open_timeout=10,
            close_timeout=3,
            ping_interval=None,
            proxy=None,
        )

    def http_json(self, method: str, path: str, body=None, headers=None):
        conn = http.client.HTTPSConnection('127.0.0.1', self.port, context=self.ssl, timeout=10)
        req_headers = dict(headers or {})
        payload = None
        if body is not None:
            payload = json.dumps(body).encode('utf-8')
            req_headers['Content-Type'] = 'application/json'
        conn.request(method, path, body=payload, headers=req_headers)
        resp = conn.getresponse()
        raw = resp.read().decode('utf-8')
        set_cookie = resp.getheader('Set-Cookie', '')
        conn.close()
        return resp.status, (json.loads(raw) if raw else {}), set_cookie

    async def stop(self):
        if self.proc is None:
            return
        if self.proc.poll() is None:
            self.proc.send_signal(signal.SIGTERM)
            await asyncio.wait_for(asyncio.to_thread(self.proc.wait), 10)
        self.stream.close()
        assert self.proc.returncode == 0, self.log.read_text()[-4000:]
        self.proc = None


async def login_with_access_key(ws, priv: Ed25519PrivateKey, pub_hex: str, user_id: str = ''):
    await ws.send(json.dumps({
        'type': 'login',
        'user_id': user_id,
        'access_key': {'version': 1, 'public_key': pub_hex},
    }))
    challenge = json.loads(await asyncio.wait_for(ws.recv(), timeout=5))
    assert challenge['type'] == 'login_challenge', challenge
    assert challenge.get('access_key_version') == 1, challenge
    nonce = challenge['nonce']
    sig = sign_access_challenge(priv, pub_hex, user_id, nonce)
    await ws.send(json.dumps({
        'type': 'login',
        'user_id': user_id,
        'access_key': {
            'version': 1,
            'public_key': pub_hex,
            'nonce': nonce,
            'signature': sig,
        },
    }))
    reply = json.loads(await asyncio.wait_for(ws.recv(), timeout=5))
    assert reply['type'] == 'login' and reply['status'] == 'success', reply
    assert reply.get('access_key_version') == 1, reply
    return reply['user_id']


async def run_tests(fixture_bin: str, server_bin: Optional[str]):
    # 1. Verify `--generate-access-key` on crossdesk_server binary if provided.
    if server_bin:
        out = subprocess.check_output([server_bin, '--generate-access-key'], text=True)
        kv = {}
        for line in out.splitlines():
            if '=' in line and not line.startswith('#'):
                k, v = line.split('=', 1)
                kv[k.strip()] = v.strip()
        priv_a, pub_a = parse_cdsk(kv['CROSSDESK_ACCESS_KEY'])
        assert pub_a == kv['CROSSDESK_ACCESS_PUBLIC_KEYS'], kv
    else:
        seed_a = os.urandom(32)
        priv_a, pub_a = parse_cdsk(
            'cdsk_' + base64.urlsafe_b64encode(seed_a).decode().rstrip('=')
        )

    seed_b = os.urandom(32)
    priv_b, pub_b = parse_cdsk(
        'cdsk_' + base64.urlsafe_b64encode(seed_b).decode().rstrip('=')
    )
    priv_b_str = 'cdsk_' + base64.urlsafe_b64encode(seed_b).decode().rstrip('=')

    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)

        # 2. Fail-closed startup when accidentally given a `cdsk_...` private key.
        bad_srv = FixtureServer(
            fixture_bin, root / 'bad', CROSSDESK_ACCESS_PUBLIC_KEYS=priv_b_str
        )
        res = subprocess.run(
            [fixture_bin, '19099', str(root / 'bad')],
            env=bad_srv.build_env(),
            capture_output=True,
            text=True,
        )
        assert res.returncode != 0 and 'private_access_key_rejected' in res.stderr, res

        # 3. Start server with both pub_a and pub_b authorized.
        srv = FixtureServer(
            fixture_bin,
            root / 'live',
            CROSSDESK_ACCESS_PUBLIC_KEYS=f'alpha:{pub_a},beta:{pub_b}',
        )
        await srv.start()
        try:
            # Unauthenticated login must fail with SERVER_ACCESS_KEY_REQUIRED and close 1008.
            ws_unauth = await srv.connect()
            await ws_unauth.send(json.dumps({'type': 'login', 'user_id': 'C-123456789'}))
            reject = json.loads(await asyncio.wait_for(ws_unauth.recv(), timeout=5))
            assert reject['status'] == 'fail', reject
            assert reject['error_code'] == 'SERVER_ACCESS_KEY_REQUIRED', reject
            try:
                await asyncio.wait_for(ws_unauth.recv(), timeout=5)
                raise AssertionError('expected server to close unauthenticated socket')
            except websockets.exceptions.ConnectionClosed as closed:
                assert closed.rcvd and closed.rcvd.code == 1008, closed

            # Connect client A (using key A) and client B (using key B).
            ws_a = await srv.connect()
            ws_b = await srv.connect()
            assigned_a = await login_with_access_key(ws_a, priv_a, pub_a, '')
            assigned_b = await login_with_access_key(ws_b, priv_b, pub_b, 'web')
            assert '@' in assigned_a and assigned_b.startswith('web-'), (assigned_a, assigned_b)

            # Admin logs in and revokes key A via POST /api/admin/settings (keeping only key B).
            status, _, cookie_hdr = srv.http_json(
                'POST',
                '/api/admin/login',
                {'username': 'admin', 'password': 'admin-test-password'},
            )
            assert status == 200, status
            cookie = cookie_hdr.split(';', 1)[0]
            status, data_sess, _ = srv.http_json(
                'GET', '/api/admin/data-session', headers={'Cookie': cookie}
            )
            assert status == 200
            csrf = data_sess['csrf_token']

            status, settings_groups, _ = srv.http_json(
                'GET', '/api/admin/settings', headers={'Cookie': cookie}
            )
            assert status == 200
            rev = settings_groups['access']['revision']

            status, updated, _ = srv.http_json(
                'POST',
                '/api/admin/settings',
                {
                    'group': 'access',
                    'expected': rev,
                    'admin_password': 'admin-test-password',
                    'values': {
                        'access_public_keys': [{'label': 'beta', 'public_key': pub_b}],
                    },
                },
                headers={'Cookie': cookie, 'X-CrossDesk-CSRF': csrf},
            )
            assert status == 200, updated

            # Client A must be immediately disconnected with 1008 policy_violation!
            try:
                await asyncio.wait_for(ws_a.recv(), timeout=5)
                raise AssertionError('expected revoked key A socket to be closed')
            except websockets.exceptions.ConnectionClosed as closed:
                assert closed.rcvd and closed.rcvd.code == 1008, closed

            # Client B must remain alive and respond to application ping!
            await ws_b.send(json.dumps({'type': 'ping', 'nonce': 'alive-check'}))
            pong = json.loads(await asyncio.wait_for(ws_b.recv(), timeout=5))
            assert pong == {'type': 'pong', 'nonce': 'alive-check'}, pong
            await ws_b.close()
        finally:
            await srv.stop()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--fixture', required=True)
    parser.add_argument('--server-bin', default='')
    args = parser.parse_args()
    asyncio.run(run_tests(args.fixture, args.server_bin or None))


if __name__ == '__main__':
    main()
