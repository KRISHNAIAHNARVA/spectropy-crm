# SPECTROPY CRM (Cloudflare Pages + D1)

Follow the [GitHub and Cloudflare deployment guide](./DEPLOYMENT_GUIDE.md) step by step.

- index.html / src ........ React CRM shell and legacy-compatible CRM screens
- public/ .................. branded logo and app icon
- functions/api/login.js ... individual account email/password login
- functions/api/profile.js . signed-in user's profile and password updates
- functions/api/accounts.js . team account creation and password resets
- functions/api/password.js . enforces temporary-password changes
- functions/api/state.js ... role-scoped CRM data in D1 (with conflict check)
- functions/_state_access.js . lead visibility and write permissions
- functions/_middleware.js . authenticates API requests and enforces password resets
- functions/_auth.js ........ Super Admin bootstrap and temporary passwords
- migrations/0001_init.sql . initial D1 tables
- migrations/0002_superadmin_profile.sql . Super Admin profile table
- migrations/0003_user_accounts.sql . individual login accounts
- wrangler.toml ............ Cloudflare Pages and D1 configuration
- .dev.vars.example ........ rename to .dev.vars for local testing

Reports include date-range sales, team, and lead-source analytics with Excel workbook export and print-to-PDF. Lead records include one-tap call, WhatsApp, and SMS links.
Desktop navigation uses a left dock; on mobile it opens from the three-line button. Profile, due follow-ups, eligible incentives/commissions, and logout are grouped in the top-right menu.

Commands: npm ci · npm run db:local · npm run build · npm run dev:api · npm run dev

For local development, build once with `npm run build`, start `npm run dev:api` in one terminal, and start `npm run dev` in a second terminal. Open `http://127.0.0.1:5173`; Vite proxies `/api` requests to Wrangler on port `8788`.

New team accounts receive a generated temporary password and must change it at first login. Deliver the temporary password securely and never include it in SMS/WhatsApp.

For local Super Admin sign-in, configure `SUPERADMIN_EMAIL`, `SUPERADMIN_PASSWORD`, and `SESSION_SECRET` in `.dev.vars`. For deployment, configure them as Cloudflare Pages secrets; never commit `.dev.vars`. The remote D1 migrations and deployment are pending; follow the guide and verify backups before release.
