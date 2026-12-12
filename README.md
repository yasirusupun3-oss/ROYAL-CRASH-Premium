# ROYAL CRASH — Single-Project Demo v2

This version is a **single Vercel project**. It removes the separate `client` and `server` service imports. The Vite frontend builds to `dist/`; the Express API is deployed as one Vercel Function at `api/[...route].js`.

## Features
- Player registration and login
- Password hashing with bcrypt
- JWT-authenticated sessions
- PostgreSQL database
- First administrator seeded from environment variables
- Admin dashboard: player list, account counts, demo coin balance adjustment
- Premium responsive crash-game demo UI
- Virtual coins only; no payment, deposit, withdrawal, or real-money wagering

## 1. Database
Create a PostgreSQL database using Neon or another PostgreSQL provider. Copy its connection string.

## 2. Environment variables
Add these in Vercel → Project → Settings → Environment Variables:

- `DATABASE_URL` — PostgreSQL connection string
- `JWT_SECRET` — long random secret, at least 32 characters
- `ADMIN_EMAIL` — initial admin email
- `ADMIN_PASSWORD` — strong initial admin password

The first administrator is created automatically the first time the API connects to the database. There is no public admin registration route. Keep the admin credentials private.

For local development, copy `.env.example` to `.env` and fill in the values.

## 3. Deploy to Vercel
1. Upload the contents of this ZIP to a **new or clean GitHub repository** (the files must be at repository root).
2. Import that repository into Vercel.
3. Select the root directory `./`.
4. Framework preset: Vite (or Other if auto-detection requires it).
5. Build command: `npm run build`
6. Output directory: `dist`
7. Add the four environment variables above.
8. Deploy.

There is only one project root. Do not import `client` and `server` separately.

## 4. Run locally
```bash
npm install
cp .env.example .env
# Edit .env with a PostgreSQL URL and secrets
npm run dev
```
Open `http://localhost:5173`. Vite proxies `/api` to the local Express API on port 3001.

## 5. Admin login
Use the `ADMIN_EMAIL` and `ADMIN_PASSWORD` values you set in Vercel Environment Variables. The admin account is not created through the public registration screen.

## Important limitations
- The crash game is a browser-side demonstration and uses temporary in-memory UI state. It is not a certified game engine.
- The PostgreSQL database stores player accounts, password hashes, demo balances and admin demo-adjustment activity. This prototype does not yet persist individual game rounds.
- Vercel serverless functions are not a persistent Socket.IO server. This single-project version uses HTTP API endpoints for authentication/admin and a local demo simulation in the browser; it does not claim production multiplayer synchronization.
- No real-money betting, deposits, withdrawals, payment processing, or gambling wallet is implemented. Obtain independent Sri Lankan legal advice and all required approvals before considering any real-money functionality.
- Before production use, add rate limiting, email verification, password reset, CSRF/session hardening, audit logging, database backups, and a security review.
