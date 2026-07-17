# MetroMule

Warren ↔ Ann Arbor peer convenience ops: Tech Conduit, Pantry Pipeline, Peer Express rides, and Marketplace hauls.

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

1. Sign in at `/admin/login` (production password was set as `metromule-dev` — change it with `wrangler secret put ADMIN_PASSWORD`)
2. Settings → set Venmo / Zelle / Cash App handles
3. Upload QR images
4. Open a pantry week + create Fri/Sun trips

## Notes

- Payments are P2P gifts (Venmo / Zelle / Cash App), confirmed manually in the admin payment queue.
- R2 was not enabled on the account at setup time, so files use KV instead.
