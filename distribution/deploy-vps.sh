#!/usr/bin/env bash
# ==============================================================================
# KasaOS v1.0 — 1-Command Ubuntu / Debian VPS Installer (Demo & Production)
#
# Usage A — Fresh VPS (auto-launches Caddy on 80/443 with Let's Encrypt SSL):
#   DOMAIN=demo.yourdomain.com MODE=demo \
#     USDT_TRC20="TYourTronTrc20Address..." \
#     USDT_EVM="0xYourPolygonArbitrumBscAddress..." \
#     bash deploy-vps.sh
#
# Usage B — Shared Multi-Site VPS (ports 80/443 already used by Nginx/Caddy):
#   DOMAIN=demo.yourdomain.com MODE=demo EXISTING_PROXY=true PORT=3100 \
#     USDT_TRC20="TYourTronTrc20Address..." \
#     USDT_EVM="0xYourPolygonArbitrumBscAddress..." \
#     bash deploy-vps.sh
# ==============================================================================
set -euo pipefail

INSTALL_DIR="${INSTALL_DIR:-/opt/kasa-os}"
IMAGE="${IMAGE:-ghcr.io/samanboss44-wq/kasa-os:latest}"
MODE="${MODE:-demo}"
RAW_DOMAIN="${DOMAIN:-}"
RAW_EXISTING_PROXY="${EXISTING_PROXY:-auto}"
RAW_HOST_PORT="${PORT:-}"

usage() {
  cat <<'EOF'
Usage:
  DOMAIN=demo.yourdomain.com MODE=demo|prod [EXISTING_PROXY=true|false] [PORT=3100] \
    [USDT_TRC20=T...] [USDT_EVM=0x...] bash deploy-vps.sh

Required environment variables:
  DOMAIN          Public DNS hostname pointing to this VPS (e.g. demo.kasaos.dev)

Optional environment variables:
  MODE            "demo" (auto-resets SQLite every 60m, open sandbox) or "prod" (persistent + strict auth). Default: demo
  EXISTING_PROXY  "true" to skip bundled Caddy on 80/443 and bind 127.0.0.1:${PORT:-3100}:3100 only
                  (also auto-enabled automatically whenever port 80 or 443 is already in use on the VPS!)
  PORT            Local loopback port on 127.0.0.1 when EXISTING_PROXY is active (default: 3100)
  USDT_TRC20      Direct self-custody TRON (TRC20) USDT address for 0%-fee instant on-chain verification
  USDT_EVM        Direct self-custody EVM (0x...) address for Polygon / Arbitrum / BSC USDT & USDC verification
  IMAGE           Container image to deploy (default: ghcr.io/samanboss44-wq/kasa-os:latest)
EOF
}

if [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  usage
  exit 0
fi

if [[ "${EUID:-$(id -u)}" -ne 0 ]]; then
  echo "[ERROR] Please run deploy-vps.sh as root (e.g., sudo DOMAIN=... MODE=... bash deploy-vps.sh)." >&2
  exit 1
fi

# Strip accidental scheme or trailing path from DOMAIN
DOMAIN="${RAW_DOMAIN#https://}"
DOMAIN="${DOMAIN#http://}"
DOMAIN="${DOMAIN%%/*}"
DOMAIN="${DOMAIN// /}"

if [[ -z "${DOMAIN}" ]]; then
  echo "[ERROR] DOMAIN is required." >&2
  usage >&2
  exit 1
fi

if [[ "${MODE}" != "demo" && "${MODE}" != "prod" ]]; then
  echo "[ERROR] Invalid MODE='${MODE}'. Expected 'demo' or 'prod'." >&2
  exit 1
fi

if [[ "${RAW_EXISTING_PROXY}" != "auto" && "${RAW_EXISTING_PROXY}" != "true" && "${RAW_EXISTING_PROXY}" != "false" ]]; then
  echo "[ERROR] Invalid EXISTING_PROXY='${RAW_EXISTING_PROXY}'. Expected 'true', 'false', or omit for auto-detect." >&2
  exit 1
fi

echo "==> [1/6] Checking system packages, Docker Engine & Docker Compose plugin..."
export DEBIAN_FRONTEND=noninteractive

NEED_APT_UPDATE=0
for bin in curl openssl ca-certificates; do
  if ! command -v "${bin}" >/dev/null 2>&1; then
    NEED_APT_UPDATE=1
  fi
done

if [[ "${NEED_APT_UPDATE}" -eq 1 ]] && command -v apt-get >/dev/null 2>&1; then
  apt-get update -y
  apt-get install -y ca-certificates curl gnupg openssl
fi

if ! command -v docker >/dev/null 2>&1; then
  echo "    Installing Docker Engine via get.docker.com..."
  curl -fsSL https://get.docker.com | sh
fi

if ! docker compose version >/dev/null 2>&1; then
  echo "    Installing docker-compose-plugin..."
  if command -v apt-get >/dev/null 2>&1; then
    apt-get update -y
    apt-get install -y docker-compose-plugin
  else
    echo "[ERROR] 'docker compose' plugin is missing and apt-get is unavailable." >&2
    exit 1
  fi
fi

if command -v systemctl >/dev/null 2>&1; then
  systemctl enable --now docker >/dev/null 2>&1 || true
fi

echo "==> [2/6] Preparing ${INSTALL_DIR} & inspecting ports 80/443..."
mkdir -p "${INSTALL_DIR}/backups"
chmod 700 "${INSTALL_DIR}" "${INSTALL_DIR}/backups"

ENV_FILE="${INSTALL_DIR}/.env"

read_existing_env() {
  local key="$1"
  if [[ ! -f "${ENV_FILE}" ]]; then
    return 0
  fi
  local line
  line="$(grep -E "^${key}=" "${ENV_FILE}" | tail -n 1 || true)"
  if [[ -z "${line}" ]]; then
    return 0
  fi
  local val="${line#*=}"
  val="${val#\"}"
  val="${val%\"}"
  val="${val#\'}"
  val="${val%\'}"
  printf '%s' "${val}"
}

is_placeholder_secret() {
  local val="$1"
  [[ -z "${val}" || "${val}" == change-me* || "${val}" == kasa-local-* ]]
}

ports_80_443_in_use() {
  if command -v ss >/dev/null 2>&1; then
    if ss -tulpn 2>/dev/null | grep -Eq ':(80|443)([[:space:]]|$)'; then
      return 0
    fi
  fi
  if command -v lsof >/dev/null 2>&1; then
    if lsof -nP -iTCP:80 -iTCP:443 -sTCP:LISTEN >/dev/null 2>&1; then
      return 0
    fi
  fi
  return 1
}

KASA_CADDY_OWNED=0
if docker ps --format '{{.Names}}' 2>/dev/null | grep -qx 'kasa-caddy'; then
  KASA_CADDY_OWNED=1
fi

HOST_PORT="${RAW_HOST_PORT:-$(read_existing_env "KASA_HOST_PORT")}"
HOST_PORT="${HOST_PORT:-3100}"
if ! [[ "${HOST_PORT}" =~ ^[0-9]+$ ]] || (( HOST_PORT < 1 || HOST_PORT > 65535 )); then
  echo "[ERROR] Invalid PORT='${HOST_PORT}'. Expected numeric TCP port (1-65535)." >&2
  exit 1
fi

if [[ "${RAW_EXISTING_PROXY}" == "true" ]]; then
  USE_EXISTING_PROXY="true"
  PROXY_REASON="EXISTING_PROXY=true explicitly requested"
elif [[ "${KASA_CADDY_OWNED}" -eq 0 ]] && ports_80_443_in_use; then
  USE_EXISTING_PROXY="true"
  PROXY_REASON="port 80/443 detected already in use by existing VPS web server (safeguarding live sites)"
  echo "    [SAFEGUARD] Port 80/443 is already in use on this VPS!"
  echo "    Skipping bundled Caddy container and binding KasaOS exclusively to 127.0.0.1:${HOST_PORT}."
else
  USE_EXISTING_PROXY="false"
  PROXY_REASON="ports 80/443 managed by bundled kasa-caddy (automatic Let's Encrypt HTTPS)"
fi

echo "==> [3/6] Resolving cryptographic secrets & environment configuration..."
EXISTING_AUTH_SECRET="$(read_existing_env "KASA_AUTH_SECRET")"
EXISTING_LICENSE_SECRET="$(read_existing_env "KASA_LICENSE_SECRET")"

if [[ -n "${KASA_AUTH_SECRET:-}" ]] && ! is_placeholder_secret "${KASA_AUTH_SECRET}"; then
  FINAL_AUTH_SECRET="${KASA_AUTH_SECRET}"
  AUTH_SECRET_SOURCE="environment override"
elif ! is_placeholder_secret "${EXISTING_AUTH_SECRET}"; then
  FINAL_AUTH_SECRET="${EXISTING_AUTH_SECRET}"
  AUTH_SECRET_SOURCE="preserved from ${ENV_FILE}"
else
  FINAL_AUTH_SECRET="$(openssl rand -hex 32)"
  AUTH_SECRET_SOURCE="newly generated (32-byte hex)"
fi

if [[ -n "${KASA_LICENSE_SECRET:-}" ]] && ! is_placeholder_secret "${KASA_LICENSE_SECRET}"; then
  FINAL_LICENSE_SECRET="${KASA_LICENSE_SECRET}"
  LICENSE_SECRET_SOURCE="environment override"
elif ! is_placeholder_secret "${EXISTING_LICENSE_SECRET}"; then
  FINAL_LICENSE_SECRET="${EXISTING_LICENSE_SECRET}"
  LICENSE_SECRET_SOURCE="preserved from ${ENV_FILE}"
else
  FINAL_LICENSE_SECRET="$(openssl rand -hex 32)"
  LICENSE_SECRET_SOURCE="newly generated (32-byte hex)"
fi

# Preserve existing wallet and gateway settings when re-deploying unless overridden
FINAL_USDT_TRC20="${USDT_TRC20:-${KASA_DIRECT_USDT_ADDRESS:-$(read_existing_env "KASA_DIRECT_USDT_ADDRESS")}}"
FINAL_USDT_EVM="${USDT_EVM:-${KASA_DIRECT_EVM_ADDRESS:-$(read_existing_env "KASA_DIRECT_EVM_ADDRESS")}}"

if [[ -n "${KASA_DIRECT_USDT_NETWORK:-}" ]]; then
  FINAL_USDT_NETWORK="${KASA_DIRECT_USDT_NETWORK}"
elif [[ -n "${FINAL_USDT_TRC20}" && -n "${FINAL_USDT_EVM}" ]]; then
  FINAL_USDT_NETWORK="TRC20 · Polygon · Arbitrum · BEP20"
elif [[ -n "${FINAL_USDT_TRC20}" ]]; then
  FINAL_USDT_NETWORK="TRC20"
elif [[ -n "${FINAL_USDT_EVM}" ]]; then
  FINAL_USDT_NETWORK="Polygon · Arbitrum · BEP20"
else
  FINAL_USDT_NETWORK="$(read_existing_env "KASA_DIRECT_USDT_NETWORK")"
  FINAL_USDT_NETWORK="${FINAL_USDT_NETWORK:-TRC20 / Polygon}"
fi

if [[ "${MODE}" == "demo" ]]; then
  FINAL_DEMO_MODE="true"
  FINAL_AUTH_STRICT="false"
else
  FINAL_DEMO_MODE="false"
  FINAL_AUTH_STRICT="true"
fi

# Optional gateway / RPC / delivery settings (preserve existing values if present)
FINAL_TRONGRID_API_KEY="${TRONGRID_API_KEY:-$(read_existing_env "TRONGRID_API_KEY")}"
FINAL_EVM_RPC_URL="${KASA_EVM_RPC_URL:-$(read_existing_env "KASA_EVM_RPC_URL")}"
FINAL_POLYGON_RPC_URL="${KASA_POLYGON_RPC_URL:-$(read_existing_env "KASA_POLYGON_RPC_URL")}"
FINAL_ARBITRUM_RPC_URL="${KASA_ARBITRUM_RPC_URL:-$(read_existing_env "KASA_ARBITRUM_RPC_URL")}"
FINAL_BSC_RPC_URL="${KASA_BSC_RPC_URL:-$(read_existing_env "KASA_BSC_RPC_URL")}"
FINAL_SALES_TELEGRAM_URL="${KASA_SALES_TELEGRAM_URL:-$(read_existing_env "KASA_SALES_TELEGRAM_URL")}"
FINAL_SALES_EMAIL="${KASA_SALES_EMAIL:-$(read_existing_env "KASA_SALES_EMAIL")}"

FINAL_OXAPAY_KEY="${OXAPAY_MERCHANT_API_KEY:-$(read_existing_env "OXAPAY_MERCHANT_API_KEY")}"
FINAL_NOWPAYMENTS_KEY="${NOWPAYMENTS_API_KEY:-$(read_existing_env "NOWPAYMENTS_API_KEY")}"
FINAL_NOWPAYMENTS_IPN="${NOWPAYMENTS_IPN_SECRET:-$(read_existing_env "NOWPAYMENTS_IPN_SECRET")}"
FINAL_CRYPTO_PRO_URL="${KASA_CRYPTO_CHECKOUT_PRO_URL:-$(read_existing_env "KASA_CRYPTO_CHECKOUT_PRO_URL")}"
FINAL_CRYPTO_AGENCY_URL="${KASA_CRYPTO_CHECKOUT_AGENCY_URL:-$(read_existing_env "KASA_CRYPTO_CHECKOUT_AGENCY_URL")}"
FINAL_CRYPTO_CLOUD_URL="${KASA_CRYPTO_CHECKOUT_CLOUD_URL:-$(read_existing_env "KASA_CRYPTO_CHECKOUT_CLOUD_URL")}"

FINAL_CHECKOUT_PRO_URL="${KASA_CHECKOUT_PRO_URL:-$(read_existing_env "KASA_CHECKOUT_PRO_URL")}"
FINAL_CHECKOUT_AGENCY_URL="${KASA_CHECKOUT_AGENCY_URL:-$(read_existing_env "KASA_CHECKOUT_AGENCY_URL")}"
FINAL_CHECKOUT_CLOUD_URL="${KASA_CHECKOUT_CLOUD_URL:-$(read_existing_env "KASA_CHECKOUT_CLOUD_URL")}"
FINAL_POLAR_SECRET="${POLAR_WEBHOOK_SECRET:-$(read_existing_env "POLAR_WEBHOOK_SECRET")}"
FINAL_PADDLE_SECRET="${PADDLE_WEBHOOK_SECRET:-$(read_existing_env "PADDLE_WEBHOOK_SECRET")}"
FINAL_CREEM_SECRET="${CREEM_WEBHOOK_SECRET:-$(read_existing_env "CREEM_WEBHOOK_SECRET")}"

FINAL_RESEND_KEY="${RESEND_API_KEY:-$(read_existing_env "RESEND_API_KEY")}"
FINAL_FROM_EMAIL="${KASA_LICENSE_FROM_EMAIL:-$(read_existing_env "KASA_LICENSE_FROM_EMAIL")}"
FINAL_FROM_EMAIL="${FINAL_FROM_EMAIL:-KasaOS Licenses <licenses@${DOMAIN}>}"

umask 077
cat > "${ENV_FILE}" <<EOF
# KasaOS VPS Environment — Managed by deploy-vps.sh
DOMAIN="${DOMAIN}"
KASA_IMAGE="${IMAGE}"
KASA_HOST_PORT="${HOST_PORT}"
EXISTING_PROXY="${USE_EXISTING_PROXY}"
NODE_ENV="production"
PORT="3100"
HOSTNAME="0.0.0.0"
DATABASE_URL="file:/app/data/kasa.db"

# Cryptographic Secrets (preserved across upgrades)
KASA_AUTH_SECRET="${FINAL_AUTH_SECRET}"
KASA_LICENSE_SECRET="${FINAL_LICENSE_SECRET}"

# Runtime Mode (${MODE})
KASA_PUBLIC_APP_URL="https://${DOMAIN}"
KASA_DEMO_MODE="${FINAL_DEMO_MODE}"
KASA_AUTH_STRICT="${FINAL_AUTH_STRICT}"

# Rail 3 — Direct Self-Custody On-Chain USDT/USDC Verifier (0% fee, instant key)
KASA_DIRECT_USDT_ADDRESS="${FINAL_USDT_TRC20}"
KASA_DIRECT_EVM_ADDRESS="${FINAL_USDT_EVM}"
KASA_DIRECT_USDT_NETWORK="${FINAL_USDT_NETWORK}"
TRONGRID_API_KEY="${FINAL_TRONGRID_API_KEY}"
KASA_EVM_RPC_URL="${FINAL_EVM_RPC_URL}"
KASA_POLYGON_RPC_URL="${FINAL_POLYGON_RPC_URL}"
KASA_ARBITRUM_RPC_URL="${FINAL_ARBITRUM_RPC_URL}"
KASA_BSC_RPC_URL="${FINAL_BSC_RPC_URL}"
KASA_SALES_TELEGRAM_URL="${FINAL_SALES_TELEGRAM_URL}"
KASA_SALES_EMAIL="${FINAL_SALES_EMAIL}"

# Rail 2 — Optional Automated Multi-Coin Gateways (OxaPay / NOWPayments)
OXAPAY_MERCHANT_API_KEY="${FINAL_OXAPAY_KEY}"
NOWPAYMENTS_API_KEY="${FINAL_NOWPAYMENTS_KEY}"
NOWPAYMENTS_IPN_SECRET="${FINAL_NOWPAYMENTS_IPN}"
KASA_CRYPTO_CHECKOUT_PRO_URL="${FINAL_CRYPTO_PRO_URL}"
KASA_CRYPTO_CHECKOUT_AGENCY_URL="${FINAL_CRYPTO_AGENCY_URL}"
KASA_CRYPTO_CHECKOUT_CLOUD_URL="${FINAL_CRYPTO_CLOUD_URL}"

# Rail 1 — Optional Global Card / Merchant-of-Record Gateways (Creem / Polar / Paddle)
KASA_CHECKOUT_PRO_URL="${FINAL_CHECKOUT_PRO_URL}"
KASA_CHECKOUT_AGENCY_URL="${FINAL_CHECKOUT_AGENCY_URL}"
KASA_CHECKOUT_CLOUD_URL="${FINAL_CHECKOUT_CLOUD_URL}"
POLAR_WEBHOOK_SECRET="${FINAL_POLAR_SECRET}"
PADDLE_WEBHOOK_SECRET="${FINAL_PADDLE_SECRET}"
CREEM_WEBHOOK_SECRET="${FINAL_CREEM_SECRET}"

# Optional Transactional License Email Delivery (Resend)
RESEND_API_KEY="${FINAL_RESEND_KEY}"
KASA_LICENSE_FROM_EMAIL="${FINAL_FROM_EMAIL}"
EOF
chmod 600 "${ENV_FILE}"

echo "==> [4/6] Writing docker-compose.yml (EXISTING_PROXY=${USE_EXISTING_PROXY})..."
umask 022

if [[ "${USE_EXISTING_PROXY}" == "true" ]]; then
  cat > "${INSTALL_DIR}/docker-compose.yml" <<'EOF'
services:
  kasa-os:
    image: ${KASA_IMAGE:-ghcr.io/samanboss44-wq/kasa-os:latest}
    container_name: kasa-os
    restart: unless-stopped
    env_file:
      - .env
    ports:
      - "127.0.0.1:${KASA_HOST_PORT:-3100}:3100"
    volumes:
      - kasa_data:/app/data
    healthcheck:
      test:
        [
          "CMD-SHELL",
          "wget --no-verbose --tries=1 --spider http://127.0.0.1:3100/api/health || wget --no-verbose --tries=1 --spider http://127.0.0.1:3100/launch || exit 1",
        ]
      interval: 30s
      timeout: 5s
      retries: 3
      start_period: 25s

volumes:
  kasa_data:
    driver: local
EOF
else
  cat > "${INSTALL_DIR}/Caddyfile" <<EOF
${DOMAIN} {
    encode zstd gzip
    reverse_proxy kasa-os:3100
}
EOF

  cat > "${INSTALL_DIR}/docker-compose.yml" <<'EOF'
services:
  kasa-os:
    image: ${KASA_IMAGE:-ghcr.io/samanboss44-wq/kasa-os:latest}
    container_name: kasa-os
    restart: unless-stopped
    env_file:
      - .env
    expose:
      - "3100"
    volumes:
      - kasa_data:/app/data
    healthcheck:
      test:
        [
          "CMD-SHELL",
          "wget --no-verbose --tries=1 --spider http://127.0.0.1:3100/api/health || wget --no-verbose --tries=1 --spider http://127.0.0.1:3100/launch || exit 1",
        ]
      interval: 30s
      timeout: 5s
      retries: 3
      start_period: 25s
    networks:
      - kasa_net

  caddy:
    image: caddy:2-alpine
    container_name: kasa-caddy
    restart: unless-stopped
    depends_on:
      - kasa-os
    ports:
      - "80:80"
      - "443:443"
      - "443:443/udp"
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy_data:/data
      - caddy_config:/config
    networks:
      - kasa_net

volumes:
  kasa_data:
    driver: local
  caddy_data:
    driver: local
  caddy_config:
    driver: local

networks:
  kasa_net:
    driver: bridge
EOF
fi

echo "==> [5/6] Creating SQLite snapshot script (${INSTALL_DIR}/backup-sqlite.sh)..."
cat > "${INSTALL_DIR}/backup-sqlite.sh" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="/opt/kasa-os/backups"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
TIMESTAMP="$(date -u +%Y%m%d-%H%M%S)"
RAW_TARGET="${BACKUP_DIR}/kasa-${TIMESTAMP}.db"

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

# Use an ephemeral Alpine + SQLite container attached to kasa_data for a clean online .backup snapshot
if docker volume inspect kasa-os_kasa_data >/dev/null 2>&1; then
  VOLUME_NAME="kasa-os_kasa_data"
else
  VOLUME_NAME="$(docker inspect kasa-os --format '{{ range .Mounts }}{{ if eq .Destination "/app/data" }}{{ .Name }}{{ end }}{{ end }}')"
fi

if [[ -z "${VOLUME_NAME}" ]]; then
  echo "[ERROR] Could not locate the kasa-os /app/data Docker volume." >&2
  exit 1
fi

docker run --rm \
  -v "${VOLUME_NAME}:/source:ro" \
  -v "${BACKUP_DIR}:/backup" \
  alpine:3.20 \
  sh -c "apk add --no-cache sqlite >/dev/null && sqlite3 /source/kasa.db \".backup '/backup/kasa-${TIMESTAMP}.db'\""

gzip -f "${RAW_TARGET}"
chmod 600 "${RAW_TARGET}.gz"
find "${BACKUP_DIR}" -type f -name "kasa-*.db.gz" -mtime +"${RETENTION_DAYS}" -delete

echo "[OK] SQLite backup saved to ${RAW_TARGET}.gz"
EOF
chmod 700 "${INSTALL_DIR}/backup-sqlite.sh"

echo "==> [6/6] Pulling containers & launching KasaOS..."
cd "${INSTALL_DIR}"
docker compose pull
docker compose up -d --remove-orphans

cat <<EOF

================================================================================
 KasaOS v1.0 Container Running — Target Domain: https://${DOMAIN}
================================================================================
 Deployment Mode      : ${MODE} (KASA_DEMO_MODE=${FINAL_DEMO_MODE}, KASA_AUTH_STRICT=${FINAL_AUTH_STRICT})
 Reverse Proxy Mode   : EXISTING_PROXY=${USE_EXISTING_PROXY} (${PROXY_REASON})
 Install Directory    : ${INSTALL_DIR}
 Environment File     : ${ENV_FILE}
 KASA_AUTH_SECRET     : ${AUTH_SECRET_SOURCE}
 KASA_LICENSE_SECRET  : ${LICENSE_SECRET_SOURCE}
 Direct TRC20 Wallet  : ${FINAL_USDT_TRC20:-"(not set — pass USDT_TRC20=T... to enable TRC20 instant verifier)"}
 Direct EVM Wallet    : ${FINAL_USDT_EVM:-"(not set — pass USDT_EVM=0x... to enable Polygon/Arbitrum/BSC verifier)"}

 Live URLs:
   - Product & Checkout Landing : https://${DOMAIN}/launch
   - Workspace & POS Terminal   : https://${DOMAIN}/
   - License Activation Portal  : https://${DOMAIN}/settings#license
EOF

if [[ "${USE_EXISTING_PROXY}" == "true" ]]; then
  cat <<EOF

--------------------------------------------------------------------------------
 EXISTING VPS REVERSE-PROXY SNIPPETS (KasaOS bound safely to 127.0.0.1:${HOST_PORT})
 Existing sites on ports 80/443 were NOT touched. Add ONE of the blocks below:
--------------------------------------------------------------------------------
 [Option A — Existing Host Caddy (/etc/caddy/Caddyfile)]
   ${DOMAIN} {
       encode zstd gzip
       reverse_proxy 127.0.0.1:${HOST_PORT}
   }
   # Then reload: systemctl reload caddy

 [Option B — Existing Host Nginx (/etc/nginx/sites-available/${DOMAIN})]
   server {
       server_name ${DOMAIN};
       location / {
           proxy_pass http://127.0.0.1:${HOST_PORT};
           proxy_set_header Host \$host;
           proxy_set_header X-Real-IP \$remote_addr;
           proxy_set_header X-Forwarded-Proto \$scheme;
       }
   }
   # Enable & issue SSL: ln -sf /etc/nginx/sites-available/${DOMAIN} /etc/nginx/sites-enabled/ && nginx -t && systemctl reload nginx && certbot --nginx -d ${DOMAIN}
EOF
fi

cat <<EOF

--------------------------------------------------------------------------------
 Daily SQLite Backup Reminder:
   Test a snapshot right now:
     ${INSTALL_DIR}/backup-sqlite.sh
   Enable automatic daily backups at 03:00 UTC via root crontab (crontab -e):
     0 3 * * * ${INSTALL_DIR}/backup-sqlite.sh >> /var/log/kasa-backup.log 2>&1
================================================================================
EOF
