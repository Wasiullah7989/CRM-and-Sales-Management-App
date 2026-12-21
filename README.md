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
SEED_ADMIN_PASSWORD=<local-admin-password-at-least-12-characters>
SEED_USER_PASSWORD=<local-user-password-at-least-12-characters>
ALLOW_WEAK_DEMO_PASSWORDS=false
JWT_SECRET=<at-least-32-random-characters>
FRONTEND_URL=http://localhost:3001
PORT=3000
LLM_API_KEY=<your-private-openrouter-api-key>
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

The seed creates `admin@example.com` (admin) and `user@example.com` (sales representative), using `SEED_ADMIN_PASSWORD` and `SEED_USER_PASSWORD` respectively. It also creates `rep2@example.test` using `SEED_DEMO_PASSWORD`. The login page displays `admin@example.com` / `admin` and `user@example.com` / `user` as local demo credentials. To use them, set the matching seed password variables and `ALLOW_WEAK_DEMO_PASSWORDS=true` before seeding; weak demo passwords are allowed only outside production and must never be enabled in a deployed environment. Authentication uses an HTTP-only session cookie; `JWT_SECRET` is required and must stay private.

Admins can use the Team page to edit account details and roles, and deactivate or reactivate accounts. Deactivation preserves CRM history; the signed-in account and last active administrator cannot be deactivated or demoted.

Run backend checks from `backend` with `npm test`, `npm run lint`, and `npm run build`. Run the frontend linter with `npm run lint` from `frontend`.

## Lead management

The Leads workspace is available from the sidebar after signing in. It supports creating, viewing, editing, and archiving leads; searching by name/email; filtering by status/source (and owner for admins); sorting; and pagination.

The authenticated API provides:

- `POST /leads` to create a lead
- `GET /leads` to list with `search`, `status`, `source`, `ownerId`, `page`, `pageSize`, `sortBy`, and `sortOrder` query parameters
- `GET /leads/:id` to view a lead
- `PATCH /leads/:id` to update a lead
- `PATCH /leads/:id/archive` to archive a lead

Sales reps can access only their own leads and are assigned as owner when creating one. Admins can view and reassign leads; an assigned owner must be an active sales representative. Archived leads are hidden from regular lead lists. Lead detail pages include working Activities, Deals, and Tasks tabs.

## Companies and contacts

The Companies and Contacts workspaces support create, list, search, update, and delete. Company detail pages show related contacts, active leads, and deals; contact detail pages show their linked company, leads, and deals. Sales reps work with their own records, while admins can assign records to active sales reps.

Leads can be linked to a company and contact from their create/edit form. A contact selected for a lead must belong to the same company; selecting a company-linked contact can fill in its company.

The authenticated API provides:

- `POST /companies`, `GET /companies`, `GET /companies/:id`, `PATCH /companies/:id`, and `DELETE /companies/:id`
- `POST /contacts`, `GET /contacts`, `GET /contacts/:id`, `PATCH /contacts/:id`, and `DELETE /contacts/:id`

Deleting a company removes its links from contacts, leads, and deals; the related records remain. Contacts with tasks cannot be deleted until those task links are removed.

Authentication provides login/logout, protected API routes, role checks, and admin-only user endpoints. The seed script and ERD are part of the existing database foundation.

## Deals, tasks, and activities

The Deals workspace supports create, list, edit, archive, stage filtering, and detail pages with stage history. Each deal belongs to a lead and at least one company or contact. Open deal stages can move forward or to Won/Lost; Won and Lost are terminal. Every deal starts with a history entry, and stage changes plus history writes run in one database transaction.

The Tasks workspace supports creating tasks linked to at least one lead, contact, or deal; updating task details and status; and filtering by status, upcoming due date, or overdue due date. Statuses are Pending, Completed, and Cancelled. Sales reps can see and update only tasks assigned to them. Admins can assign tasks to active sales reps.

Activities are notes attached to exactly one lead or deal and are returned newest first. Lead detail pages show related activities, deals, and tasks; deal detail pages show stage history, activities, and tasks.

The authenticated API provides:

- `POST /deals`, `GET /deals`, `GET /deals/:id`, and `PATCH /deals/:id` for deal CRUD; `PATCH /deals/:id/archive` archives a deal.
- `PATCH /deals/:id/stage` changes a deal stage and records its history in the same transaction.
- `PATCH /deals/:id/associations` updates company/contact links on an existing deal.
- `POST /tasks`, `GET /tasks`, and `PATCH /tasks/:id` create, list, and update tasks. Use `dueWindow=upcoming` or `dueWindow=overdue` to filter pending tasks.
- `POST /activities` and `GET /activities?leadId=:id` or `GET /activities?dealId=:id` add and list notes.

The existing Prisma schema and initial migration already contain the deal, stage-history, task, and activity models, so no database migration is needed for these features.

See [docs/erd.md](docs/erd.md) for the planned database design. `backend/.env.example` lists the environment variables without real credentials.

## AI lead assistance

The lead detail Overview provides AI-generated summaries and editable email drafts. Configure only `LLM_API_KEY` in the private `backend/.env` using an OpenRouter API key; the app defaults to OpenRouter's `openai/gpt-4o-mini` model. This gateway key-only setup does not accept arbitrary provider keys: the key must belong to OpenRouter. Existing `OPENAI_API_KEY` and optional `OPENAI_MODEL` settings remain supported for backward compatibility. AI calls time out after 15 seconds and report provider/configuration errors without exposing the API key.

The authenticated endpoints are `POST /leads/:id/ai/summary` and `POST /leads/:id/ai/email-draft`. Sales representatives can use them only for their own active leads; admins can use them for any active lead. The AI receives only the lead name, company name, status, source, priority, notes, and up to five recent activity notes. Structured email/phone fields are not selected, and email/phone-like strings in free-text fields are redacted. Generated content is not written to CRM; email drafts can be edited and copied from the UI.

## Dashboard

The authenticated dashboard at `/` reports leads by status, deal counts and value by stage, open pipeline value, won deal value, and pending/overdue task counts. Both charts filter leads and deals by their creation date and show their current status or stage. Won value uses the date a deal entered the Won stage; date filters are inclusive UTC calendar dates and default to the last 30 days. Other counts and pipeline totals are current snapshots. Sales reps see metrics for their own leads, deals, and assigned tasks. Admins see overall metrics and a per-sales-representative breakdown.

The API endpoint is `GET /dashboard`. Provide both `from` and `to` as `YYYY-MM-DD` for a custom chart and Won-value date range. A sales rep receives overall metrics scoped to their records; an admin additionally receives `perRep` summaries.

## Lead qualification automation

When a lead update explicitly sets its status to `QUALIFIED`, the backend atomically updates the lead and ensures one pending follow-up task is assigned to its current owner, due 48 hours later. The task uses `auto:qualified:{leadId}` as its unique deduplication key, so retrying the same update does not create duplicates. It appears in the lead's existing Tasks tab.
