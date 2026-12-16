# CRM frontend

The Next.js app provides the Phase 2 login screen and authenticated workspace shell.

## Run locally

From this directory, copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_API_URL` to the backend URL (default `http://localhost:3000`).

```powershell
Copy-Item .env.example .env.local
npm install
npm run dev
```

Open `http://localhost:3001/login`. The backend must be running with a configured `JWT_SECRET`, and the database must be migrated and seeded.
