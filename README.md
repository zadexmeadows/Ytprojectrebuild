# YouTube Live Chat Intelligence System

Single-admin desktop web application for capturing, monitoring, searching, investigating and exporting public YouTube live chat messages.

## Scope

This rebuild is intentionally scoped as:

- Single admin owner for now.
- Desktop browser only.
- Public YouTube live chat only.
- No Android WebView wrapper.
- No team roles in the first version.
- No bypassing private videos, login walls, captchas, deleted content or platform access controls.

## Stack

- Next.js web app
- Express API
- BullMQ worker
- PostgreSQL with Prisma
- Redis for queues, sessions and realtime fan-out
- Playwright for public live chat capture
- Server-Sent Events for realtime UI updates

## Local setup

1. Copy environment file:

cp .env.example .env

2. Start infrastructure:

docker compose up -d

3. Install dependencies:

npm install

4. Generate Prisma client:

npm run db:generate

5. Push schema and seed admin:

npm run db:push
npm run db:seed

6. Start apps after batches 2-4 are added:

npm run dev

## Default local admin

Configured in `.env`:

- Email: `SEED_ADMIN_EMAIL`
- Password: `SEED_ADMIN_PASSWORD`

Change the seeded password before real use.

## Compliance boundary

The capture system is designed only for public YouTube live chat content visible without authentication. It must not bypass login, captchas, private video restrictions, paywalls, deleted messages, blocked content or other platform controls.

## Web application

The operations console runs with the API and worker on port 3000:

PowerShell:

```powershell
Copy-Item .env.example .env
docker compose up -d
npm install
npm run db:generate
npm run db:push
npm run db:seed
npx playwright install chromium
npm run dev
```

Unix shells:

```sh
cp .env.example .env
docker compose up -d
npm install
npm run db:generate
npm run db:push
npm run db:seed
npx playwright install chromium
npm run dev
```

Sign in with the admin email and password configured in the environment. Firebase push is optional and requires the server credentials and public client settings. Review the YouTube chat selectors in `apps/worker/src/capture/youtubeAdapter.ts` if the public chat layout changes. Keep `SESSION_SECRET` private, replace the local seed password, and serve the app and API over HTTPS in production.

Troubleshooting: verify PostgreSQL and Redis are healthy first; check worker heartbeat in System Health; use the API origin matching the web origin and allow credentialed cookies for session/CSRF issues; install Playwright Chromium if capture cannot launch.
