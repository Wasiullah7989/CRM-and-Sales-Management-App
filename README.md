# CRM Sales Management App

Phase 0 local setup for a CRM sales management project: a NestJS API, Next.js frontend, PostgreSQL connection, and Swagger API docs.

## Prerequisites

- Node.js 20 or newer
- PostgreSQL 18 (or a compatible supported PostgreSQL release)
- npm

## Configure PostgreSQL

Start the PostgreSQL service and create a database named `crm_db` (for example, in pgAdmin). Copy `backend/.env.example` to `backend/.env` and set the local PostgreSQL connection:

```text
DATABASE_URL=postgresql://<user>:<password>@localhost:5432/crm_db?schema=public
SEED_DEMO_PASSWORD=<local-demo-password-at-least-12-characters>
PORT=3000
```

Keep `backend/.env` private; it is ignored by Git.

## Install and run

Open two PowerShell terminals from the project root.

Terminal 1 — backend API:

```powershell
Set-Location backend
npm install
npm run prisma:generate
npm run start:dev
```

Terminal 2 — frontend:

```powershell
Set-Location frontend
npm install
npm run dev
```

Open:

- Frontend: `http://localhost:3001` (or the URL printed by Next.js)
- API response: `http://localhost:3000`
- Swagger: `http://localhost:3000/api/docs`

The backend connects to PostgreSQL during startup. If its database URL or credentials are incorrect, the API reports a startup error instead of appearing healthy.

## Verify the setup

From another PowerShell terminal:

```powershell
Invoke-RestMethod http://localhost:3000
Invoke-WebRequest http://localhost:3000/api/docs
Invoke-WebRequest http://localhost:3001
```

The API response should be `Hello World!`; Swagger and the frontend should return HTTP 200. Next.js may use another port if 3001 is already occupied; use the URL shown in its terminal.

Run backend checks from `backend` with `npm test`, `npm run lint`, and `npm run build`. Run the frontend linter with `npm run lint` from `frontend`.

## Current milestone

This phase verifies the local app foundation only. It does not yet implement the CRM authentication, lead/deal workflows, dashboard, AI assistant, or automation required for final assignment completion. The Prisma schema, initial migration, seed script, and ERD are prepared for the database phase; running migrations/seeding is not required just to verify Phase 0.

See [docs/erd.md](docs/erd.md) for the planned database design. `backend/.env.example` lists the environment variables without real credentials.
