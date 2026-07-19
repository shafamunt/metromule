# MetroMule

Lean Warren ↔ Ann Arbor weekend purchasing and delivery pilot: Tech Conduit and Pantry
Pipeline, with small Marketplace items reviewed case by case.

**Live:** https://metromule.muntasirshafayet.workers.dev  
**Custom domain:** https://metromule.org (Workers custom domain attached; DNS may still be propagating)

Stack: React + Vite SPA, Hono API Worker, D1, KV (payment proofs / QR images).

## Local

```bash
cp .dev.vars.example .dev.vars   # set ADMIN_PASSWORD + SESSION_SECRET
npm install
npm run db:migrate:local
npm run dev
```

- App: http://localhost:5173
- Admin: `/admin/login`

## Deploy

```bash
npx wrangler secret put ADMIN_PASSWORD
npx wrangler secret put SESSION_SECRET
npm run db:migrate:remote
npm run deploy
```

## First admin steps

1. Set a strong admin password with `wrangler secret put ADMIN_PASSWORD`, then sign in at `/admin/login`
2. Settings → set Venmo / Zelle / Cash App handles
3. Upload QR images
4. Open a pantry week and create Fri/Sun logistics runs

## Notes

- MetroMule operates as a purchasing and delivery agent: customers reimburse actual item
  costs and pay a disclosed service fee.
- Venmo / Zelle / Cash App transfers are confirmed manually in the admin payment queue.
- Passenger rides and roadside assistance are not offered.
- R2 was not enabled on the account at setup time, so files use KV instead.
