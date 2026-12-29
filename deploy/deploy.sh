#!/bin/sh
# Ship the current working copy to the server and rebuild Somnifex with rootless Docker.
# Settings live in deploy/deploy.local (not in git): DEPLOY_KEY, DEPLOY_HOST, DEPLOY_DIR, DEPLOY_USER, DEPLOY_UID.
set -e
cd "$(dirname "$0")/.."
[ -f deploy/deploy.local ] && . deploy/deploy.local
: "${DEPLOY_HOST:?set DEPLOY_HOST in deploy/deploy.local}" "${DEPLOY_DIR:?}" "${DEPLOY_USER:?}" "${DEPLOY_UID:?}"
KEY="${DEPLOY_KEY:-$HOME/.ssh/id_ed25519}"
find . -name "._*" -not -path "./node_modules/*" -not -path "./backend/target/*" -delete
rsync -az --delete -e "ssh -i $KEY" --exclude node_modules --exclude '.next*' --exclude backend/target --exclude work --exclude uploads \
  --exclude '.env*' --exclude '._*' --exclude tsconfig.tsbuildinfo --exclude deploy/.env --exclude deploy/deploy.local --exclude .git \
  ./ "$DEPLOY_HOST:$DEPLOY_DIR/"
ssh -i "$KEY" "$DEPLOY_HOST" "chown -R $DEPLOY_USER:$DEPLOY_USER $DEPLOY_DIR && cd $DEPLOY_DIR/deploy &&
  sudo -u $DEPLOY_USER env XDG_RUNTIME_DIR=/run/user/$DEPLOY_UID DOCKER_HOST=unix:///run/user/$DEPLOY_UID/docker.sock docker compose up -d --build 2>&1 | tail -5"
