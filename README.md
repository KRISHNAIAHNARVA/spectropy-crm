# SPECTROPY CRM (Cloudflare Pages + D1)

Follow the "SPECTROPY CRM: Build and deploy guide" step by step.

- public/index.html ........ the CRM app (all screens)
- functions/api/login.js ... Super Admin email/password login
- functions/api/state.js ... load / save CRM data to D1 (with conflict check)
- functions/_middleware.js . blocks the API unless logged in
- migrations/0001_init.sql . database tables
- wrangler.toml ............ Cloudflare settings (paste your database_id here)
- .dev.vars.example ........ rename to .dev.vars for local testing

Reports include date-range sales, team, and lead-source analytics with Excel workbook export and print-to-PDF. Lead records include one-tap call, WhatsApp, and SMS links.

Commands: npm install · npm run db:local · npm run dev · npm run db:remote

For local Super Admin sign-in, configure `SUPERADMIN_EMAIL`, `SUPERADMIN_PASSWORD`, and `SESSION_SECRET` in `.dev.vars`. For deployment, configure them as Cloudflare Pages secrets; never commit `.dev.vars`.
