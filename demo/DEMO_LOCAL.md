# Local demo (dev mode, editable source)

For the defence: run JobAura from source on `localhost` so code can be changed live, without touching the
public site or its database. Written 2026-11-28.

## What is where

| Part | Folder | Branch | Port |
|---|---|---|---|
| Backend (NestJS, `npm run start:dev`) | `E:\JobAura-demo\NestjsBE` | `demo` | 3002 |
| Frontend (Next.js, `npm run dev`) | `E:\JobAura-demo\JobAura` | `demo` | 3000 |
| Dev database + Redis (`demo/compose.dev.yaml`) | Docker project `jobaura-dev` | - | Postgres 5434, Redis 6379 |
| AI service (FastAPI, GPU) | `E:\Final_Year_Project\AIService` | `main` | 8001 |

- The `demo` branches are git worktrees of `E:\clone\NestjsBE` and `E:\Final_Year_Project\Frontend\JobAura`.
  Edits here never change `main`, and the production Docker build (which builds from those two folders) never
  sees them.
- The dev database is `jobaura_dev` on port **5434**. The public site's database is on port **5433**: never
  point a dev `.env` at 5433.
- `.env` files are git-ignored and hold secrets; they were copied from the existing ones. Backend changes:
  `DATABASE_URL` -> `localhost:5434/jobaura_dev`, plus `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`.

## Start (this PC)

```powershell
# 1. Dev database and Redis
cd E:\JobAura-demo\NestjsBE\demo
docker compose -f compose.dev.yaml up -d

# 2. AI service (GPU), if it is not running yet
cd E:\Final_Year_Project\AIService
.\.venv\Scripts\python -m uvicorn app.main:app --env-file .env --host 0.0.0.0 --port 8001

# 3. Backend (new terminal)
cd E:\JobAura-demo\NestjsBE
npm run start:dev          # wait for "Nest application successfully started"

# 4. Frontend (new terminal)
cd E:\JobAura-demo\JobAura
npm run dev                # open http://localhost:3000
```

Sign in with `demo.candidate@jobaura.test` or `demo.recruiter@jobaura.test` (same password as on the site).

## Changing code during the demo

- Frontend: save a file and the page updates by itself (hot reload).
- Backend: `start:dev` watches files and restarts in a few seconds.
- Database schema: `npx prisma migrate dev --name <change>` in `E:\JobAura-demo\NestjsBE` (applies only to the
  dev database, because the demo `.env` points at 5434).
- Keep or drop the edits afterwards: `git -C E:\JobAura-demo\JobAura status`, then commit on `demo` or
  `git checkout -- .` to throw them away. Never merge `demo` into `main` without checking.

## What does not work in dev

| Feature | Why | For the demo |
|---|---|---|
| Account emails (confirm, reset) | No `RESEND_API_KEY`: the backend only logs "Mail not sent" | Use the two demo accounts |
| Stripe top-up | No Stripe keys; Stripe's webhook cannot reach localhost | Show it on the public site |
| Google sign-in | The localhost callback must be registered in Google Cloud | Use email and password |
| Session revocation in Redis | No `AUTH_REDIS_URL` ("degraded" warning) | Sign-in still works |

## Data: one database (production) since 2026-11-29

The old separate dev data is no longer used. Production (port 5433 on the main PC) is the only real database.
The laptop runs on a **copy of production**, restored into its local Postgres on 5434, so edits there never touch
the public site. Refresh the copy whenever the laptop needs newer data.

1. Main PC (makes the copy; it is also a backup):
   ```powershell
   $f = "jobaura-prod-copy-for-laptop-$(Get-Date -Format yyyyMMdd-HHmm).dump"
   docker exec jobaura-postgres-1 pg_dump -U jobaura -d jobaura -Fc -f /tmp/$f
   docker cp jobaura-postgres-1:/tmp/$f F:\JobAura_DB_Backups\$f
   docker exec jobaura-postgres-1 rm /tmp/$f
   ```
2. Move the `.dump` file to the laptop **by USB only** (it holds real accounts, CVs and password hashes; never
   by chat, email or a cloud drive).
3. Laptop:
   ```powershell
   cd D:\clone\NestjsBE\demo
   docker compose -f compose.dev.yaml up -d
   docker cp D:\path\to\<file>.dump jobaura-dev-postgres-1:/tmp/prod.dump
   docker exec jobaura-dev-postgres-1 pg_restore -U jobaura -d jobaura_dev --clean --if-exists --no-owner /tmp/prod.dump
   cd ..; npx prisma migrate status      # must say localhost:5434 and "up to date"
   ```
   The laptop backend `.env` keeps `DATABASE_URL` on `localhost:5434/jobaura_dev`.
4. Uploaded files (avatars, CVs, offer files) live in the `jobaura_uploads` volume, not in the database, so they
   do not come with the copy; pages still work, those images and files just do not open.

## AI service on this PC, demo on another laptop (Tailscale)

The AI service already listens on all interfaces (`--host 0.0.0.0`), and the backend calls it server to
server with `X-AI-Service-Key` (no CORS involved).

1. Install Tailscale on both machines, same account. Note this PC's Tailscale IP (`tailscale ip -4`).
2. On this PC, allow inbound TCP 8001 only from `100.64.0.0/10` (Windows Firewall, Tailscale range).
3. On the laptop: clone both repos and check out `demo`, copy the two `.env` files (by USB, never by chat or
   email), and in the backend `.env` set `AI_SERVICE_URL=http://<tailscale-ip>:8001` and
   `AI_SERVICE_TIMEOUT_MS=30000`.
4. The laptop needs its own dev database: run `demo/compose.dev.yaml` there, then
   `npx prisma migrate deploy`, then either restore a dump of the dev database (it also holds 6 non-demo
   accounts) or run the seed scripts, which are git-ignored and must be copied by hand:
   `prisma/seed-realistic.ts`, `prisma/seed-activity.ts`, `prisma/seed-data/realistic-v2.json`.
5. Check from the laptop: `curl http://<tailscale-ip>:8001/health`.

## How the dev data was made (2026-11-28)

```bash
# in E:\clone\NestjsBE, with the dev database URL set explicitly (dotenv does not override it)
export DATABASE_URL='postgresql://jobaura:jobaura_password@localhost:5434/jobaura_dev?schema=public'
node node_modules/prisma/build/index.js migrate status    # must say localhost:5434
node node_modules/prisma/build/index.js migrate deploy
SEED_CONFIRM=wipe-demo-data DEMO_PASSWORD=... npx ts-node prisma/seed-realistic.ts
SEED_CONFIRM=replace-demo-activity CONTRACT_GRACE_MINUTES=4320 npx ts-node prisma/seed-activity.ts
```

The old dev database was backed up first to `F:\JobAura_DB_Backups\jobaura_dev-before-demo-20261128.dump`.
