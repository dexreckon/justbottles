# JustBottles

Factory management app for a water bottle plant — production, waste, sales, costs, expenses, debts, and worker management.

## Stack

- Next.js (App Router, TypeScript)
- Prisma 6.10 + Neon PostgreSQL
- NextAuth v5 (Credentials, JWT strategy)
- Tailwind CSS v4

## Deployment

**Step 1 — Get a database.**
Create a free project at [neon.tech](https://neon.tech) and copy its connection string.

**Step 2 — Push to GitHub.**
Push this repository to a GitHub repo.

**Step 3 — Import to Vercel.**
Import the repo in Vercel, then add these Environment Variables:
- `DATABASE_URL` — the Neon connection string from Step 1
- `AUTH_SECRET` — a random 32+ character string (`openssl rand -base64 32`)

**Step 4 — Deploy.**
Vercel runs `prisma generate && prisma migrate deploy && next build` automatically on every deploy.

**Step 5 — Seed the database (once, locally).**
```
DATABASE_URL="<your Neon connection string>" npm run seed
```
This creates the admin user, one worker user, and the 10 starter products.

**Step 6 — Log in.**
Visit `https://your-app.vercel.app/login` and sign in with `admin` / `admin123`.

**Step 7 — Set real prices.**
All seeded products start at Rs 0. Go to the Products page and set real prices before workers start using the Sale screen.

## Local development

```
npm install
npx prisma migrate dev
npm run seed
npm run dev
```

## Default accounts (change after first login)

| Role   | Username | Password  |
|--------|----------|-----------|
| Admin  | admin    | admin123  |
| Worker | worker1  | worker123 |
