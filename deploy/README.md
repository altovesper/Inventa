# Deploy

Inventa runs as a Next.js server (`next start`) behind Caddy at https://inventa.scripta.web.id.

The server is the SCRIPTA home box (Arch Linux) behind a Cloudflare Tunnel. Caddy listens on
`127.0.0.1:80` with one `http://:80` site; every demo host is a `handle` block in
`/etc/caddy/scripta-demos.caddy`, imported once into that site. The tunnel route for
`inventa.scripta.web.id` points at `http://localhost:80`.

## Layout on the server

| Path | What |
|---|---|
| `/data/apps/inventa` | Source from `git archive HEAD`, built in place with pnpm |
| `inventa-web.service` | `next start` on `127.0.0.1:3100`, runs as `admin`, enabled at boot |

PGlite runs in the browser, so the server holds no database.

## One-time setup

1. As `admin`: `npm i -g --prefix ~/.local pnpm@11.5.0`.
2. Run `bash deploy/deploy.sh` once; the restart step fails until the unit exists.
3. As root: copy `deploy/inventa-web.service` to `/etc/systemd/system/`, `systemctl enable --now inventa-web`,
   and add `deploy/Caddyfile.inventa` to `/etc/caddy/scripta-demos.caddy`, then `caddy validate` and
   `systemctl reload caddy`.

## Update

```bash
bash deploy/deploy.sh
```
