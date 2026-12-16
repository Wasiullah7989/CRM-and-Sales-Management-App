# CRM Sales Management App

CRM sales management application with a NestJS API, Next.js frontend, PostgreSQL connection, Swagger API docs, authentication, and linked company, contact, and lead records.

## Prerequisites

- Node.js 20 or newer
- PostgreSQL 18 (or a compatible supported PostgreSQL release)
- npm

## Configure PostgreSQL

Start the PostgreSQL service and create a database named `crm_db` (for example, in pgAdmin). Copy `backend/.env.example` to `backend/.env` and set the local PostgreSQL connection:

```text
DATABASE_URL=postgresql://<user>:<password>@localhost:5432/crm_db?schema=public
SEED_DEMO_PASSWORD=<local-demo-password-at-least-12-characters>
JWT_SECRET=<at-least-32-random-characters>
FRONTEND_URL=http://localhost:3001
PORT=3000
```

Keep `backend/.env` private; it is ignored by Git.
Generate a signing secret with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

## Install and run

Open two PowerShell terminals from the project root.

Terminal 1 — backend API:

```powershell
Set-Location backend
npm install
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
npm run start:dev
```

Terminal 2 — frontend:

```powershell
Set-Location frontend
Copy-Item .env.example .env.local
npm install
npm run dev
```

Open:

- Frontend: `http://localhost:3001` (or the URL printed by Next.js)
- API response: `http://localhost:3000`
- Swagger: `http://localhost:3000/api/docs`
- Login: `http://localhost:3001/login`

The backend connects to PostgreSQL during startup. If its database URL or credentials are incorrect, the API reports a startup error instead of appearing healthy.

## Verify the setup

From another PowerShell terminal:

```powershell
Invoke-RestMethod http://localhost:3000
Invoke-WebRequest http://localhost:3000/api/docs
Invoke-WebRequest http://localhost:3001
```

The API response should be `Hello World!`; Swagger and the frontend should return HTTP 200. Next.js may use another port if 3001 is already occupied; use that port in both `FRONTEND_URL` and `frontend/.env.local`.

The seed creates `admin@example.test`, `rep1@example.test`, and `rep2@example.test`. Their shared password is the local `SEED_DEMO_PASSWORD`. Authentication uses an HTTP-only session cookie; `JWT_SECRET` is required and must stay private.

Run backend checks from `backend` with `npm test`, `npm run lint`, and `npm run build`. Run the frontend linter with `npm run lint` from `frontend`.

## Lead management

The Leads workspace is available from the sidebar after signing in. It supports creating, viewing, editing, and archiving leads; searching by name/email; filtering by status/source (and owner for admins); sorting; and pagination.

The authenticated API provides:

- `POST /leads` to create a lead
- `GET /leads` to list with `search`, `status`, `source`, `ownerId`, `page`, `pageSize`, `sortBy`, and `sortOrder` query parameters
- `GET /leads/:id` to view a lead
- `PATCH /leads/:id` to update a lead
- `PATCH /leads/:id/archive` to archive a lead

Sales reps can access only their own leads and are assigned as owner when creating one. Admins can view and reassign leads; an assigned owner must be an active sales representative. Archived leads are hidden from regular lead lists. The detail page includes placeholder Activities, Deals, and Tasks tabs for later phases.

## Companies and contacts

The Companies and Contacts workspaces support create, list, search, update, and delete. Company detail pages show related contacts, active leads, and deals; contact detail pages show their linked company, leads, and deals. Sales reps work with their own records, while admins can assign records to active sales reps.

Leads can be linked to a company and contact from their create/edit form. A contact selected for a lead must belong to the same company; selecting a company-linked contact can fill in its company. Existing deals can update their company/contact associations through `PATCH /deals/:id/associations`.

The authenticated API provides:

- `POST /companies`, `GET /companies`, `GET /companies/:id`, `PATCH /companies/:id`, and `DELETE /companies/:id`
- `POST /contacts`, `GET /contacts`, `GET /contacts/:id`, `PATCH /contacts/:id`, and `DELETE /contacts/:id`
- `PATCH /deals/:id/associations` to set or clear company/contact links on an existing deal

Deleting a company removes its links from contacts, leads, and deals; the related records remain. Contacts with tasks cannot be deleted until those task links are removed.

Authentication provides login/logout, protected API routes, role checks, and admin-only user endpoints. The existing Prisma schema and initial migration already contain the company/contact relationships, so this feature does not require a database migration. The seed script and ERD are part of the existing database foundation. Full deal management, dashboard reporting, AI assistance, and automation are not included here.

See [docs/erd.md](docs/erd.md) for the planned database design. `backend/.env.example` lists the environment variables without real credentials.
