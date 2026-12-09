# IPL Auction Simulator

A full-stack, real-time multiplayer **IPL Auction Simulator** supporting **Mega**, **Mini**, and **Custom** auctions with verified season-specific BCCI rules (IPL 2022, 2024, 2025, 2026, and 2027), official retention salary slabs, two-step 2025 Right to Match (RTM) hikes, server-authoritative PostgreSQL bidding transactions, Supabase integration, and CSV/PDF reporting.

## Architecture

- **Frontend (`client/`)**: React 18, TypeScript, Vite, Tailwind CSS v4, Socket.IO Client, optional `@supabase/supabase-js` Realtime, `jspdf` + `jspdf-autotable` for PDF report generation.
- **Backend (`server/`)**: Node.js, Express, TypeScript, Socket.IO, `pg` (row-locked `BEGIN ... COMMIT` PostgreSQL transactions), Zod validation, optional `@supabase/supabase-js`.
- **Database (`server/migrations/`)**: PostgreSQL 16+ schema compatible with both local PostgreSQL and Supabase PostgreSQL.

## Quick Start (Local PostgreSQL)

1. Install dependencies:
   ```bash
   npm run install:all
   ```
2. Configure `.env` and `client/.env` (pre-configured for local PostgreSQL `ipl_auction_db` using `.env.example`).
3. Run migrations & seed verified IPL data:
   ```bash
   npm run migrate
   npm run seed
   ```
4. Start both backend (`:4000`) and frontend (`:5173`):
   ```bash
   npm run dev
   ```

## Configuring Supabase (Optional Cloud PostgreSQL & Realtime)

1. Create a project at [supabase.com](https://supabase.com).
2. Run the SQL migrations in order (`server/migrations/001_initial_schema.sql` and `server/migrations/002_supabase_realtime_and_rls.sql`) via Supabase SQL Editor or by pointing `DATABASE_URL` in `.env` to your Supabase Postgres connection string and running `npm run migrate && npm run seed`.
3. Set the following in `.env` and `client/.env`:
   - `.env`:
     - `DATABASE_URL` (Supabase PostgreSQL connection string)
     - `SUPABASE_URL`
     - `SUPABASE_ANON_KEY`
     - `SUPABASE_SERVICE_ROLE_KEY`
   - `client/.env`:
     - `VITE_SUPABASE_URL`
     - `VITE_SUPABASE_ANON_KEY`

## External Live Cricket Data APIs (Optional)

The simulator ships with a verified BCCI/IPL official dataset (`iplt20.com`) covering 2022–2027 rulesets, 10 franchises, pre-auction snapshots, 166 players, and separate historical auction records. To enable live third-party API sync via the Automatic Data Importer (`/database`):
- `CRICAPI_KEY`: Enables CricAPI live player profile syncing.
- `ROANUZ_PROJECT_KEY` and `ROANUZ_API_KEY`: Enables Roanuz Cricket Auction API integration.
- Custom HTTPS JSON feeds can also be imported directly from the UI without extra env variables.
