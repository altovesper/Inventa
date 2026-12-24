#!/usr/bin/env bash
# Upload the committed HEAD to the server, build it there and restart the service.
# Run from the repo root in Git Bash. The last step asks for the sudo password.
set -euo pipefail
host=arch-vps-public
tmp="$(mktemp -d)"
git archive --format=tar.gz -o "$tmp/inventa.tar.gz" HEAD
scp "$tmp/inventa.tar.gz" "$host:/tmp/inventa.tar.gz"
rm -rf "$tmp"
ssh "$host" 'set -e; export PATH=$HOME/.local/bin:$PATH
  mkdir -p /data/apps/inventa && tar -xzf /tmp/inventa.tar.gz -C /data/apps/inventa && rm /tmp/inventa.tar.gz
  cd /data/apps/inventa && CI=1 pnpm install --frozen-lockfile && pnpm --filter @inventa/web build'
ssh -t "$host" "sudo systemctl restart inventa-web"
curl -s -o /dev/null -w "https://inventa.scripta.web.id/ %{http_code}\n" "https://inventa.scripta.web.id/"
