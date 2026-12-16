#!/bin/bash
set -e

CROSSDESK_SERVER_PORT=${CROSSDESK_SERVER_PORT:-9090}
if [[ ! "$CROSSDESK_SERVER_PORT" =~ ^[0-9]+$ ]] ||
   [ "$CROSSDESK_SERVER_PORT" -lt 1 ] || [ "$CROSSDESK_SERVER_PORT" -gt 65535 ]; then
  echo "Error: CROSSDESK_SERVER_PORT must be an integer between 1 and 65535." >&2
  exit 1
fi

# Compose runs initialization separately. Standalone containers and older
# Compose files still use this entrypoint to prepare their persistent data.
if [ "${1:-}" != "--skip-init" ]; then
  /docker/init.sh
fi

exec /crossdesk-server/crossdesk_server "$CROSSDESK_SERVER_PORT"
