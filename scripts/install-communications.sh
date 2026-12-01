#!/usr/bin/env bash
# Separate from catalog sync and payments. Run as root on the application server.
set -euo pipefail
APP_DIR="/opt/domstroy"
ENV_FILE="$APP_DIR/.env"
if [ "$(id -u)" -ne 0 ] || [ ! -f "$ENV_FILE" ]; then
  echo "Run as root after the application environment has been created" >&2
  exit 1
fi

# Only Telegram uses this local SOCKS5 endpoint. Never configure a global proxy.
if ! grep -q '^TELEGRAM_PROXY_URL=' "$ENV_FILE"; then
  printf '\nTELEGRAM_PROXY_URL=socks5h://127.0.0.1:9050\n' >> "$ENV_FILE"
fi
PROXY="$(sed -n -E 's/^TELEGRAM_PROXY_URL=(.*)$/\1/p' "$ENV_FILE" | head -n1 | tr -d "\"'")"
if [[ "$PROXY" == "socks5h://127.0.0.1:9050" || "$PROXY" == "socks5://127.0.0.1:9050" ]]; then
  if ! command -v tor >/dev/null 2>&1; then
    apt-get update -qq
    DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends tor
  fi
  systemctl enable --now tor@default
fi

cat > /usr/local/bin/domstroy-communications <<'SCRIPT'
#!/usr/bin/env bash
set -euo pipefail
SECRET="$(sed -n -E 's/^CATALOG_SYNC_SECRET=(.*)$/\1/p' /opt/domstroy/.env | head -n1 | sed -E 's/^"//; s/"$//')"
[ -n "$SECRET" ] || exit 1
PORT="$(grep -oE '127\.0\.0\.1:[0-9]+' /etc/nginx/conf.d/domstroy-upstream.conf | head -n1 | cut -d: -f2)"
[ -n "$PORT" ] || exit 1
# Header goes over stdin so the secret is not present in the process arguments.
printf 'Authorization: Bearer %s\n' "$SECRET" | curl -fsS --max-time 110 -X POST --header @- "http://127.0.0.1:${PORT}/api/communications/maintenance"
SCRIPT
chmod 700 /usr/local/bin/domstroy-communications
cat > /etc/systemd/system/domstroy-communications.service <<'UNIT'
[Unit]
Description=DomStroy: retry customer messages and expire communication data
After=network-online.target

[Service]
Type=oneshot
ExecStart=/usr/local/bin/domstroy-communications
TimeoutStartSec=115
UNIT
cat > /etc/systemd/system/domstroy-communications.timer <<'UNIT'
[Unit]
Description=DomStroy: maintain customer communications every minute

[Timer]
OnBootSec=2min
OnUnitInactiveSec=1min
Unit=domstroy-communications.service

[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
systemctl enable --now domstroy-communications.timer
