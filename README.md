# SPECTROPY CRM (Cloudflare Pages + D1)

Follow the [GitHub and Cloudflare deployment guide](./DEPLOYMENT_GUIDE.md) step by step.

- index.html / src ........ React CRM shell and legacy-compatible CRM screens
- public/ .................. branded logo and app icon
- functions/api/login.js ... individual account email/password login
- functions/api/profile.js . signed-in user's profile and password updates
- functions/api/accounts.js . team account creation and password resets
- functions/api/password.js . enforces temporary-password changes
- functions/api/signup.js .. self sign-up; an administrator approves the account on the Team page
- functions/api/enquiry.js . public enquiry forms; Admins read and assign all, staff only their own
- functions/api/photo.js ... visit selfies, stored outside the CRM document
- functions/api/state.js ... role-scoped CRM data in D1 (with conflict check)
- functions/api/tracker.js . Live Tracker: Punch in / GPS points / Punch out and tracking reports
- functions/_state_access.js . lead visibility and write permissions
- functions/_middleware.js . authenticates API requests and enforces password resets
- functions/_auth.js ........ Super Admin bootstrap and temporary passwords
- migrations/0001_init.sql . initial D1 tables
- migrations/0002_superadmin_profile.sql . Super Admin profile table
- migrations/0003_user_accounts.sql . individual login accounts
- migrations/0004_field_tracker.sql . Live Tracker sessions and GPS points
- migrations/0005_user_chat.sql . chat messages
- migrations/0006_visit_photos.sql . visit selfies
- migrations/0007_enquiries.sql . enquiries
- android/ ................. Capacitor Android app (loads the live site; background GPS for Live Tracker)
- wrangler.toml ............ Cloudflare Pages and D1 configuration
- .dev.vars.example ........ rename to .dev.vars for local testing

Leads open in a Table view (sortable, optionally grouped) or a Kanban view grouped by stage, sales staff & admin, state, district, city, programme, grade, source and more; drag cards between stage or staff columns to move or reassign them. Leads and Reports share multi-select filters (stage, staff, state, district, city, programme, grade, source, lead type, added by, team type), date presets including the April–March financial year, and active/inactive status.

Reports has ten views — Overview, Pipeline by stage, Sales team, State & district, Programmes & grades, Sources & trends, Follow-ups, Collections, a custom Matrix (any rows × columns × measure) and the Lead list. "Excel (all reports)" downloads a formatted workbook with one sheet per table and the active filters on every sheet; "PDF" prints the current report or all reports in landscape. A lead's programmes and grades come from its current quotation, or from the optional "programmes and grades of interest" on the lead form before it is quoted (logic in `src/lead-report.mjs`, Excel writer in `src/xlsx.mjs`). Lead records include one-tap call, WhatsApp, and SMS links.
**Live Tracker** (menu item, `/live-tracker`) records field travel from the first Punch in of the day to the last Punch out. Each GPS fix is uploaded in batches (queued offline on the phone), and the server computes distance from them (`src/field-tracker.mjs`): fixes worse than ±100 m, moves under 20 m (GPS drift) and jumps faster than 200 km/h are ignored. Views: Live status (who is tracking now, last location, today's distance; managers can end a forgotten session), Route & GPS log (route sketch, Google Maps link and every point with segment and cumulative distance), and Day-wise, Weekly and Monthly reports with a trend chart (columns, moving average, least-squares trend line), Excel and PDF. Staff see only themselves; Admins with team or all-leads rights see their team; channel partners and distributors see their own sales staff. A session left open is closed at its last GPS fix when the person next punches in. In a web browser GPS runs only while the page is open; the Android app keeps tracking in the background with a visible notification.

**Enquiry forms** are three public pages, no login: `/sales-enquiry`, `/academic-enquiry` and `/sample-books-request`. `/enquiry` links to all three. Every active Admin, and the Super Admin, sees each submission under Enquiries (`/enquiries`), with a count on the profile menu and dashboard, and can assign it to any active user except a school login. Other staff see and update only the enquiries assigned to them. The app checks for new ones once a minute while it is open; it does not send email. The fields and their checks are all in `src/enquiry-forms.mjs`. Apply migration `0007_enquiries.sql` before deploying.

The look is shared with SPECTROPY Academy: page colours, icons and heading art are in `src/theme.mjs`, all styles in `src/styles.css`. Desktop navigation uses a floating left dock; on phones it moves to the foot of the screen with four pages and More. Profile, due follow-ups, eligible incentives/commissions, user guide downloads, and logout are grouped in the top-right menu.

User guides: the Word originals are in `docs/user-guides/`, the PDFs in `public/guides/`. After changing a guide, export it to PDF under the same name in `public/guides/`. Each login can download only its own role's guides (`functions/_guides.js`), through a link that works for five minutes; the files, and the app downloads, are left out of the Android build. The training slides (PowerPoint, one file for each role) are in `public/guides/` and use the same protected links; the deck for all users is in `docs/presentations/` and is not served.

Commands: npm ci · npm run db:local · npm run build · npm run dev:api · npm run dev

iPhone, iPad and computers: the site is an installable web app (`public/manifest.webmanifest`). `/install` has the steps, including Add to Home Screen. `public/sw.js` only shows `offline.html` when the site cannot be reached; it never caches CRM data. iOS has no background GPS for web apps, so Live Tracker there needs the CRM open with the screen on.

Android app: `capacitor.config.json` sets `server.url` to the live site (`https://spectropy-crm.pages.dev`; change it if the site uses another address, then rebuild). Build with `npm run android:release` (needs JDK 21 and the Android SDK, platform 37; set `sdk.dir` in `android/local.properties`). Release signing reads `android/keystore.properties`, which is never committed; keep the keystore and its passwords backed up, because app updates must be signed with the same key. Copy the APK and AAB to `public/downloads/` before deploying so the sign-in page's download links work.

For local development, build once with `npm run build`, start `npm run dev:api` in one terminal, and start `npm run dev` in a second terminal. Open `http://127.0.0.1:5173`; Vite proxies `/api` requests to Wrangler on port `8788`.

New team accounts receive a generated temporary password and must change it at first login. Deliver the temporary password securely and never include it in SMS/WhatsApp.

For local Super Admin sign-in, configure `SUPERADMIN_EMAIL`, `SUPERADMIN_PASSWORD`, and `SESSION_SECRET` in `.dev.vars`. For deployment, configure them as Cloudflare Pages secrets; never commit `.dev.vars`. The remote D1 migrations and deployment are pending; follow the guide and verify backups before release.
