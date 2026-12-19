#!/usr/bin/env bash
# Builds the game and the relay server here, copies them to a Linux server (AWS EC2/Lightsail, any VPS) over SSH,
# and runs them there as a systemd service behind Caddy, which serves them as https.
#
#   ./deploy/deploy.sh <user@host> [path/to/key.pem]
#   e.g. ./deploy/deploy.sh ubuntu@13.250.1.2 ~/.ssh/it4409.pem
#   WITH_MYSQL=1 ./deploy/deploy.sh <user@host> [key.pem]   the first time with accounts and match records (installs MySQL)
#
# Then play at https://<ip with dashes>.sslip.io/ (a free name for the IP), or DOMAIN=game.example.com ./deploy/...
# for your own domain pointing at the server. Run it again to update the server.
# The server's firewall (AWS Security Group / Lightsail Networking) must allow inbound TCP 22, 80 and 443.
set -euo pipefail

TARGET=${1:?"usage: deploy.sh <user@host> [key.pem]"}
KEY=${2:-}
APP=/opt/it4409
# ROOT is game/, REPO the repository: the server is REPO/server. The copy on the host keeps that layout
# (APP/game/dist, APP/game/public/assets/maps, APP/server/dist), where server.cjs looks for the game.
ROOT=$(cd "$(dirname "$0")/.." && pwd)
REPO=$(cd "$ROOT/.." && pwd)
SSH_OPTS=(-o StrictHostKeyChecking=accept-new)
[ -n "$KEY" ] && SSH_OPTS+=(-i "$KEY")
HOST=${TARGET#*@}
IP=$(dig +short "$HOST" A 2>/dev/null | tail -1); IP=${IP:-$HOST}
DOMAIN=${DOMAIN:-${IP//./-}.sslip.io}

echo "== build game + server"
cd "$ROOT"
npm run build-nolog
(cd "$REPO/server" && npm install --no-audit --no-fund && npm run build)

echo "== copy to $TARGET:$APP"
STAGE=$(mktemp -d)
trap 'rm -rf "$STAGE"' EXIT
mkdir -p "$STAGE/server/dist" "$STAGE/game/public/assets"
cp -R dist "$STAGE/game/dist"
cp -R public/assets/maps "$STAGE/game/public/assets/maps"
cp "$REPO/server/dist/server.cjs" "$STAGE/server/dist/"
cp "$REPO/server/package.json" "$REPO/server/package-lock.json" "$STAGE/server/"
cp deploy/it4409.service deploy/Caddyfile "$STAGE/"
chmod -R u=rwX,go=rX "$STAGE"
COPYFILE_DISABLE=1 tar --no-xattrs -C "$STAGE" -czf "$STAGE.tgz" .
scp "${SSH_OPTS[@]}" "$STAGE.tgz" "$TARGET:/tmp/it4409.tgz"
rm -f "$STAGE.tgz"

echo "== install + (re)start on $TARGET"
ssh "${SSH_OPTS[@]}" "$TARGET" APP="$APP" DOMAIN="$DOMAIN" IP="$IP" WITH_MYSQL="${WITH_MYSQL:-0}" 'bash -s' <<'REMOTE'
set -euo pipefail
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 18 ]; then
    if command -v apt-get >/dev/null; then
        curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
        sudo apt-get install -y nodejs
    else
        curl -fsSL https://rpm.nodesource.com/setup_20.x | sudo bash -
        sudo dnf install -y nodejs || sudo yum install -y nodejs
    fi
fi
id it4409 >/dev/null 2>&1 || sudo useradd --system --no-create-home --shell /usr/sbin/nologin it4409
sudo mkdir -p "$APP"
# $APP/dist and $APP/public: the layout of deploys before the move to game/.
sudo rm -rf "$APP/dist" "$APP/public" "$APP/game" "$APP/server/dist"
sudo tar --no-same-owner -C "$APP" -xzf /tmp/it4409.tgz
sudo chmod -R u=rwX,go=rX "$APP"
rm -f /tmp/it4409.tgz
sudo npm ci --prefix "$APP/server" --omit=dev --no-audit --no-fund
sudo mv "$APP/it4409.service" /etc/systemd/system/it4409.service
command -v caddy >/dev/null || { sudo apt-get update -qq && sudo apt-get install -y -qq caddy; }
sudo mv "$APP/Caddyfile" /etc/caddy/Caddyfile
sudo mkdir -p /etc/systemd/system/caddy.service.d
printf '[Service]\nEnvironment=DOMAIN=%s IP=%s\n' "$DOMAIN" "$IP" | sudo tee /etc/systemd/system/caddy.service.d/site.conf >/dev/null
sudo chown -R root:root "$APP"
# WITH_MYSQL=1: MySQL on this server, its database and user made once, DATABASE_URL in /etc/it4409.env.
if [ "$WITH_MYSQL" = 1 ]; then
    command -v mysql >/dev/null || { sudo apt-get update -qq && sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq mysql-server; }
    sudo systemctl enable --now mysql >/dev/null
    if ! sudo grep -q '^DATABASE_URL=' /etc/it4409.env 2>/dev/null; then
        PASS=$(openssl rand -hex 16)
        # The SQL goes in on stdin (not as an argument of mysql, which other users of this server could read in the
        # process list); $PASS is expanded here, on the server, by this unquoted heredoc.
        sudo mysql <<SQL
CREATE DATABASE IF NOT EXISTS it4409_game CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER IF NOT EXISTS 'it4409'@'127.0.0.1' IDENTIFIED BY '$PASS';
ALTER USER 'it4409'@'127.0.0.1' IDENTIFIED BY '$PASS';
GRANT ALL PRIVILEGES ON it4409_game.* TO 'it4409'@'127.0.0.1';
SQL
        # Made root-only before the password goes in, so it is never readable by others.
        sudo touch /etc/it4409.env
        sudo chmod 600 /etc/it4409.env
        echo "DATABASE_URL=mysql://it4409:$PASS@127.0.0.1:3306/it4409_game" | sudo tee -a /etc/it4409.env >/dev/null
    fi
fi
sudo systemctl daemon-reload
sudo systemctl enable it4409 >/dev/null
sudo systemctl restart it4409
sudo systemctl enable caddy >/dev/null
sudo systemctl restart caddy
sleep 1
sudo systemctl --no-pager --lines=3 status it4409 caddy
REMOTE

echo "== done: https://$DOMAIN/   (stats: https://$DOMAIN/stats, logs: ssh in and run 'journalctl -u it4409 -u caddy -f')"
echo "   The first https visit can take ~30 s while Caddy gets its certificate."
