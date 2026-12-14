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

## The answers API (pol submissions)

The same app serves `/api/...` (docs/answer-protocol.md). It needs MongoDB, an S3 bucket, a GitHub App
and a few secrets. Until they are set the site works as before and the API answers 500/503.

**Before the first deploy with this change:** `docker compose version` on the server must be v2.24.0 or
newer (`env_file` with `required: false`, compose.yaml); an older one cannot read compose.yaml, so every
deploy would fail. Until `data/clean/answer-intake.json` says `"pol"`, the API takes answers to pipeline
tests only, so a test of pol never opens a second way in for real problems.

### 1. MongoDB (compose.yaml, service `mongo`)

A one-node replica set with login, reachable only inside the compose network. Before the first
`docker compose up`, create `~teeny/problems-of-life/.env.mongo` (mode 600):

```
MONGO_INITDB_ROOT_USERNAME=root
MONGO_INITDB_ROOT_PASSWORD=<openssl rand -hex 24>
MONGO_APP_USER=pol
MONGO_APP_PASSWORD=<openssl rand -hex 24>
MONGO_APP_DB=problems_of_life
```

On first start the container makes its replica-set key, creates the root and app users, and the health
check turns it into a replica set. `.env.mongo` is only read then. If the container's first start comes
before the file exists (say this change is deployed first), it waits and logs "waiting, not started"
instead of creating a database with no users; create the file, then `docker compose up -d mongo`.
deploy.sh leaves the file alone; the copy of deploy.sh used as the deploy key's forced command needs
the same one-line change (`--exclude .env.mongo`), though once the database has started the file is no
longer needed.

### 2. S3

One private bucket (Block Public Access on, SSE-S3, versioning on, a lifecycle rule that deletes old
versions after 30 days). An IAM user for the app with only this policy (the `ListBucket` grant makes a
missing object a 404 rather than a 403, which the judge relies on):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    { "Effect": "Allow", "Action": ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"], "Resource": "arn:aws:s3:::<bucket>/*" },
    { "Effect": "Allow", "Action": ["s3:ListBucket"], "Resource": "arn:aws:s3:::<bucket>" }
  ]
}
```

Rotate its access key every 90 days. Presigned links are signed with this key, so they stop working
when it is rotated: rotate while no batch is running.

### 3. GitHub

- **A GitHub App** owned by tinyhumansai, installed on this repository only, with **Actions: read and
  write** (start, read and cancel verify runs) and **Metadata: read**. Nothing else. Note its id, the
  installation id and the bot login (`<app-slug>[bot]`), and generate a private key.
- **Repository variables** (Settings → Secrets and variables → Actions → Variables): `POL_API_URL` =
  `https://problemsoflife.xyz` and `POL_OIDC_AUDIENCE` = `problems-of-life`. The workflows hold no secrets.
- **Branch `ledger`:** created by `ledger.yml` on its first run. Add a ruleset: no deletion, no force
  push. `ledger.yml` pushes there with the built-in token. Approval needed: this is an automated push
  (AGENTS.md says pushes need a person; team#78 asks for this exception).
- **Actions settings:** keep "Require approval for first-time contributors" as it is: verify.yml is
  started by the App, not by pull requests. (OIDC needs no setting: each workflow asks for its token
  with `id-token: write`.)
- **Cloudflare:** the API's clients are programs, not browsers (pol, the Actions runners, ledger.yml), and
  nginx takes traffic only from Cloudflare. Add a WAF custom rule for
  `starts_with(http.request.uri.path, "/api/")` that skips Browser Integrity Check, Security Level, the
  managed rules and Super Bot Fight Mode, and turn Bot Fight Mode off (it cannot be skipped per path).
  Check from any machine: `curl -s https://problemsoflife.xyz/api/health` prints JSON, not a challenge page.
- **Going live, last step:** once the steps above work end to end, merge an `[infra]` pull request that
  sets `data/clean/answer-intake.json` to `{"via": "pol"}`. The deploy it starts rebuilds the site with
  only the pol guide, and from then `judge-answer.yml` points answer pull requests to pol and closes
  them. Until then answers arrive as pull requests, and pol works for whoever is told the address.

### 4. `.env.local` (the API's settings, mode 600, next to compose.yaml)

Make the file first (`umask 077; touch .env.local; chmod 600 .env.local`) and put pasted secrets in with an
editor, not with `echo`, so they stay out of shell history. Keep key files (`.pem`) in a private folder
outside the app folder (`install -d -m 700 ~/pol-keys`): a deploy deletes unknown files in the app folder
and would build them into the image. Values with line breaks (the two keys) go on one line with `\n`:
`printf 'RECEIPT_SIGNING_KEY=%s\n' "$(awk '{printf "%s\\n", $0}' ~/pol-keys/receipt-key.pem)" >> .env.local`.

```
MONGODB_URI=mongodb://pol:<MONGO_APP_PASSWORD>@mongo:27017/problems_of_life?replicaSet=rs0&authSource=problems_of_life
MONGODB_DB=problems_of_life
S3_BUCKET=<bucket>
S3_REGION=<region>
AWS_ACCESS_KEY_ID=<app user's key>
AWS_SECRET_ACCESS_KEY=<app user's secret>
RECEIPT_SIGNING_KEY=<openssl genpkey -algorithm ed25519, newlines as \n>
READ_TOKEN_SECRET=<openssl rand -base64 48>
GITHUB_REPOSITORY_ID=<gh api repos/tinyhumansai/problems-of-life --jq .id>
GITHUB_APP_ID=<id>
GITHUB_APP_INSTALLATION_ID=<installation id>
GITHUB_APP_PRIVATE_KEY=<the App's PEM, newlines as \n>
GITHUB_APP_BOT_LOGIN=<app-slug>[bot]
CHECK_BACKEND=github
# Answers waiting site-wide before intake says "busy" (new accounts may fill half). About three hours of
# checking at MAX_BATCHES_IN_FLIGHT (10) × RUNNER_PARALLEL (4) slots; raise it with them.
MAX_PENDING=3000
# Sign in with GitHub (login and dashboard): an OAuth App with callback
# https://problemsoflife.xyz/api/auth/github/callback and no scopes.
GITHUB_OAUTH_CLIENT_ID=<client id>
GITHUB_OAUTH_CLIENT_SECRET=<client secret>
SESSION_SECRET=<openssl rand -base64 48>
```

Without the two `GITHUB_OAUTH_*` values the login page says sign-in is off; the rest of the site works.
Signing in with them set but no `SESSION_SECRET` fails, so set all three together.

In production the server refuses to start (and logs which variables) without `RECEIPT_SIGNING_KEY`,
`READ_TOKEN_SECRET` and `GITHUB_REPOSITORY_ID`, and, with `CHECK_BACKEND=github`, the four `GITHUB_APP_*`
values: nothing is accepted that it could not finish. An empty value counts as unset.

Then `docker compose up -d` and check `https://problemsoflife.xyz/api/health` says `"ok": true`.
Keep the receipt signing key forever (old receipts are checked with it) and back it up off the server.

### 5. Running it

- **Switch intake off** (answers already queued are still checked):
  `docker compose exec mongo mongosh -u root -p --authenticationDatabase admin problems_of_life --eval 'db.settings.updateOne({_id:"intake"},{$set:{value:"closed",updatedAt:new Date()}},{upsert:true})'`
  and back on with `value:"open"`.
- **Checks paused?** After a batch fails as a whole the dispatcher waits (1, 2, 4 … 30 minutes) and logs
  `checks paused`; `"level":"error"` after three in a row means something is broken (the App, gVisor,
  PyPI). See why with `db.runtime.findOne({_id:"dispatch"})`; to resume at once after a fix:
  `db.runtime.updateOne({_id:"dispatch"},{$set:{failures:0,pausedUntil:null}})`.
- **Answers that ended in `error`** (the check could not run): their senders can send the same file
  again. To put them all back after an outage, with the same mongosh as above:
  `db.submissions.updateMany({status:"error",purgedAt:null,"ledger.state":{$ne:"reserved"}},{$set:{status:"pending",attempts:0,skips:0,isolate:false,batchId:null,claimedAt:null,queuedAt:new Date(),verdict:null,credit:null,creditDirtyAt:new Date(),"ledger.state":"pending","ledger.fileSeq":null}})`
  (answers whose files were purged after 30 days are left out: only their senders can send them again).
- **Backups:** nightly, to a second bucket (or prefix) with a lifecycle rule keeping 30 days, written by
  an IAM user that may only `s3:PutObject` there; needs the AWS CLI on the host. Keep the root password
  out of command lines (`ps` shows them): store it once in a 0600 file in the mongo config volume, from a
  hidden prompt, `read -rsp 'root password: ' PW; printf 'password: %s\n' "$PW" | docker compose exec -T mongo
  sh -c 'umask 077; cat > /data/configdb/dump.yaml'; unset PW`, then dump with
  `docker compose exec -T mongo mongodump --archive --gzip -u root --authenticationDatabase admin --config /data/configdb/dump.yaml | aws s3 cp - s3://<backup-bucket>/mongo/<date>.archive.gz`.
  Test a restore monthly.
- **After a restore:** receipt numbers already handed out must never be reused. Before reopening intake,
  raise the counter past both the restored value and the highest receipt in the `ledger` branch, with a
  gap: `db.counters.updateOne({_id:"submission"},{$max:{value:<highest seen + 1000000>}})`.
- **Logs:** `docker compose logs -f web` (one JSON line per event; no answers, links or secrets).
