# Running the site on the server

The site runs as a Next.js server in Docker on the host behind `problemsoflife.xyz`:

```
visitor → Cloudflare (HTTPS) → nginx :443 (problemsoflife.xyz.conf) → 127.0.0.1:3220 → container (compose.yaml)
```

On every push to `main`, `.github/workflows/deploy-server.yml` sends the repo over SSH and
`deploy.sh` rebuilds the container. Until the setup below is done, that workflow skips itself.

## One-time setup (needs root on the host)

1. **Deploy user.** `teeny` (already in the `docker` group, like the TinyHumans Labs site). The app
   lives in `~teeny/problems-of-life`. Needs `rsync` and `curl`.
2. **Deploy key.** Copy `deploy.sh` to `/home/teeny/problems-of-life-deploy.sh` (outside the checkout,
   so a deploy cannot rewrite it) and add a new key to `~teeny/.ssh/authorized_keys`:
   ```
   command="/home/teeny/problems-of-life-deploy.sh",restrict ssh-ed25519 AAAA… problems-of-life-deploy
   ```
3. **nginx.** Copy `problemsoflife.xyz.conf` to `/etc/nginx/sites-available/`, link it into
   `sites-enabled/`, then `nginx -t && systemctl reload nginx`.
4. **Certificate.** A Cloudflare origin certificate for `problemsoflife.xyz` at
   `/etc/nginx/ssl/problemsoflife.xyz/origin.crt` and `origin.key`.
5. **Cloudflare.** SSL mode Full (strict); Always Use HTTPS on.
6. **GitHub secrets** (repo settings → Secrets → Actions):
   - `DEPLOY_SSH_KEY`: the private half of the deploy key
   - `DEPLOY_KNOWN_HOSTS`: the output of `ssh-keyscan -p <port> <host>`
   - `DEPLOY_TARGET`: `teeny@<host>`, plus `-p <port>` if not 22

Then run the **Deploy server** workflow once by hand and open https://problemsoflife.xyz/en.

## Running it locally the same way

```sh
docker compose up -d --build   # http://127.0.0.1:3220/en
docker compose down
```
