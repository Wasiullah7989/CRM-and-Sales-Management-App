# CRM frontend

The Next.js app provides login and authenticated workspaces for leads, companies, contacts, deals, and tasks.

## Run locally

From this directory, copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_API_URL` to the backend URL (default `http://localhost:3000`).

```powershell
Copy-Item .env.example .env.local
npm install
npm run dev
```

Open `http://localhost:3001/login`. The backend must be running with a configured `JWT_SECRET`, and the database must be migrated and seeded.

After signing in, use the sidebar to manage leads, companies, contacts, deals, and tasks. Company and contact pages show their linked records; lead and deal forms include association selectors. Lead details include activity notes, related deals, and tasks. Deal details include stage history, notes, and tasks.
