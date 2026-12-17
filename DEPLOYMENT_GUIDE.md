# SPECTROPY CRM: GitHub and Cloudflare deployment guide

This guide explains how to publish this CRM using GitHub and Cloudflare Pages. It is written for a first-time deployment on Windows.

> **Important:** Do not paste passwords, Cloudflare API tokens, recovery codes, or the contents of `.dev.vars` into GitHub, this guide, or a chat. Enter secrets only into the local terminal or Cloudflare's dashboard fields intended for secrets.

## What you will get

- Source code stored in a GitHub repository.
- A production website hosted by Cloudflare Pages, usually at `https://<project-name>.pages.dev`.
- CRM data stored in the existing Cloudflare D1 database named `spectropy-crm-db`.
- A production Super Admin login configured by you in Cloudflare.

The React front end is built with Vite from the root `index.html` and `src` folder. Its output goes into `dist`. The `public` folder contains the SPECTROPY logo and app icon. The root-level `functions` folder contains the server-side API. The D1 database keeps CRM data when you publish new website versions.

To run the CRM locally, install dependencies, apply local migrations, and build the front end:

```powershell
Set-Location C:\projects\spectropy-crm
npm ci
npm run db:local
npm run build
```

Keep two PowerShell windows open. In the first, start the local Cloudflare Functions and D1 server:

```powershell
npm run dev:api
```

In the second, start Vite:

```powershell
npm run dev
```

Open `http://127.0.0.1:5173`. Vite serves the React interface and proxies `/api` requests to Wrangler on port `8788`.

## Current project status

At the time this guide was written:

- The local Git branch is `main`.
- The existing GitHub `origin` is only a placeholder: `https://github.com/YOUR-USERNAME/spectropy-crm.git`. It must be changed to your real repository URL before pushing.
- The account, profile, password-reset, and navigation work is present locally but is not committed yet.
- `.dev.vars` contains local-only settings and is excluded by `.gitignore`. Keep it that way.
- Cloudflare D1 already has the first migration (`0001_init.sql`). The profile and team-account migrations (`0002_superadmin_profile.sql` and `0003_user_accounts.sql`) still need to be applied to the remote database.
- A Cloudflare Pages project has not yet been created.

## Part 1: Create an empty GitHub repository

1. Sign in to [GitHub](https://github.com/).
2. Select **New repository**.
3. Use a repository name such as `spectropy-crm`.
4. Choose **Private** for the safest default. You can change visibility later if you intentionally want the source code public.
5. Do **not** select options to add a README, `.gitignore`, or license. This computer already has a Git repository and those additions can make the first push more confusing.
6. Select **Create repository**.
7. Leave the GitHub page open and copy the repository's HTTPS URL. It will look like:

   `https://github.com/YOUR-GITHUB-USERNAME/spectropy-crm.git`

## Part 2: Check and push the local project

Open **PowerShell** and run these commands. Replace `YOUR-GITHUB-USERNAME` with your GitHub username.

```powershell
Set-Location C:\projects\spectropy-crm
git status --short
git check-ignore .dev.vars
git remote set-url origin https://github.com/YOUR-GITHUB-USERNAME/spectropy-crm.git
git remote -v
```

The `git check-ignore` command should report `.dev.vars`. If it does not, stop and do not stage or push files until the secret file is safely ignored.

Stage the project changes, then review every staged filename before committing:

```powershell
git add -A
git status --short
git diff --cached --name-only
```

The staged list must not contain `.dev.vars`, password files, database exports, or other private files. If `.dev.vars` appears, stop and fix `.gitignore` before continuing. If the list is correct, commit and push:

```powershell
git commit -m "Add team accounts and navigation"
git push -u origin main
```

If Git asks you to authenticate, use the browser sign-in offered by Git Credential Manager. Do not put a GitHub password or access token directly into the command.

## Part 3: Sign in to Cloudflare's command-line tool

In the same PowerShell window:

```powershell
Set-Location C:\projects\spectropy-crm
npm ci
npx wrangler whoami
```

If `whoami` says that Wrangler is not authenticated, run:

```powershell
npx wrangler login
npx wrangler whoami
```

Wrangler opens Cloudflare's sign-in page. Sign in there yourself and approve the access request.

## Part 4: Back up D1 and apply the pending migration

This project is configured to use the existing D1 database `spectropy-crm-db`. Do not create a replacement database or change the D1 ID in `wrangler.toml` as part of this deployment.

If the remote database contains important CRM data, first export a backup to a private location outside the project folder. For example:

```powershell
npx wrangler d1 export spectropy-crm-db --remote --output "$env:USERPROFILE\Documents\spectropy-crm-db-backup.sql"
```

The export can contain CRM data. Keep it private and do not commit it to GitHub.

Then apply the pending migration:

```powershell
npm run db:remote
```

Review Wrangler's output. It should show both `0002_superadmin_profile.sql` and `0003_user_accounts.sql` applied successfully. These migrations create the profile and account tables and copy any existing Super Admin profile into the account table. Do not proceed to production login if either migration fails; check that Wrangler is logged in to the correct Cloudflare account and that `wrangler.toml` points to the intended database.

## Part 5: Create the Cloudflare Pages project

1. Sign in to the [Cloudflare dashboard](https://dash.cloudflare.com/).
2. Open **Workers & Pages** (in some dashboard layouts, this is under **Compute**).
3. Choose **Create application** or **Create project**, then choose **Pages** and **Connect to Git**.
4. Authorize Cloudflare to access GitHub if asked. Give it access only to the `spectropy-crm` repository if GitHub offers that choice.
5. Select the repository and production branch `main`.
6. Use these build settings:
   - **Framework preset:** None
   - **Root directory:** `/` or leave the default
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
7. Create or save the project.

Cloudflare starts a deployment from the `main` branch. The first deployment may finish before you finish the settings below; that is okay. Do not sign in to the live app until the database binding, production secrets, and migration are all ready.

The live address will usually be:

`https://<cloudflare-pages-project-name>.pages.dev`

Cloudflare shows the exact address on the project page after deployment. The project name must be available in Cloudflare.

## Part 6: Connect the production database

In the Cloudflare Pages project:

1. Open **Settings**.
2. Find **Functions** or **Bindings**.
3. Add a **D1 database binding**.
4. Set the **Variable name** to exactly `DB`.
5. Select the existing database `spectropy-crm-db`.
6. Save the setting and trigger a new deployment if Cloudflare asks.

The variable name matters: the app's API expects the database binding to be called `DB`.

For Preview deployments, do not attach the production database unless you deliberately want test deployments to share live CRM data. Prefer to leave the production binding on the Production environment only, or use a separate test database for Preview.

## Part 7: Add production login settings

In the same project, open **Settings** and find **Variables and Secrets** (the exact menu label can vary slightly).

Add these values for the **Production** environment:

| Name | Cloudflare setting | What to enter |
|---|---|---|
| `SUPERADMIN_EMAIL` | Variable | The email address you want to use for the production Super Admin login |
| `SUPERADMIN_PASSWORD` | Secret | A new, strong password. Use at least 12 characters; a longer unique password is better |
| `SESSION_SECRET` | Secret | A newly generated random value, not your login password |

You can generate a random session secret in PowerShell:

```powershell
node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))"
```

Copy the result directly into Cloudflare's `SESSION_SECRET` secret field. Do not paste it into this guide, GitHub, or a chat.

Set the production email and password before the first successful production login. On first login, the app creates the Super Admin account in D1 using these values. After that, the saved account password is used; changing the Cloudflare bootstrap variables later does not automatically change an existing account's password.

Cloudflare secrets are separate from `.dev.vars`. The local `.dev.vars` file is not uploaded by GitHub and is not the place to configure production login.

After saving the binding and variables/secrets, redeploy the `main` deployment so the production Functions receive the updated settings.

### Team accounts and first-login password changes

After signing in as the Super Admin, open **Team & permissions** to create users such as administrators, channel partners, distributors, freelancers, sales staff, telecallers, or school contacts. Each account has its own profile and access permissions. Only the Super Admin can create another administrator account.

When an account is created or its password is reset, the CRM generates a temporary password and displays it once. Give it to the person through a secure channel. The invite message/link may contain their email and the sign-in link, but do not send the password in SMS or WhatsApp. The user must choose a new password of at least 12 characters at first sign-in before using the CRM.

## Part 8: Test the live site

1. Open the exact `pages.dev` address shown in Cloudflare.
2. Confirm the branded sign-in page loads over HTTPS.
3. Sign in with the production email and password that you configured in Cloudflare.
4. Confirm the left navigation works on desktop and as a three-line drawer on a phone-sized browser.
5. Open the top-right menu and confirm **Profile**, due follow-ups, any eligible incentive/commission summary, and **Log out** are available.
6. Open **Profile** and confirm the profile details load. You may save harmless contact/name changes to verify persistence.
7. As Super Admin, create a test team account with a unique email address. Note the temporary password shown once, then sign in as that user in a separate private/incognito browser.
8. Confirm the new user is forced to choose a new password before accessing the CRM, and that their lead visibility matches the assigned permissions. Sign out and confirm the Super Admin can still sign in.
9. Use **Log out** and confirm the sign-in page returns. Test in a private/incognito browser window as well.

Do not test with real customer data until you have confirmed the production D1 binding points to the intended database and that you have a backup.

## Optional: use your own website domain

After the `pages.dev` address works:

1. Open the Pages project in Cloudflare.
2. Find **Custom domains** and choose **Set up a custom domain**.
3. Enter a domain or subdomain that you own.
4. Follow Cloudflare's DNS instructions. If the domain is managed by another provider, add the DNS record Cloudflare specifies there.
5. Wait for Cloudflare to verify DNS and issue HTTPS.

You can use the `pages.dev` address until a custom domain is ready.

## Common problems

### Git says the remote repository was not found

Check `git remote -v`. The URL must use your real GitHub username and the exact repository name. Replace the placeholder remote with:

```powershell
git remote set-url origin https://github.com/YOUR-GITHUB-USERNAME/spectropy-crm.git
```

### The Cloudflare build cannot find the website

Confirm the Pages **Build output directory** is `dist`, the repository root directory is `/` (or blank), and the build command is `npm run build`. The `functions` folder must stay at the repository root; do not move it inside `public` or `dist`.

### Login reports that sign-in is unavailable

Check that all three production settings exist under the **Production** environment, especially `SESSION_SECRET`, and redeploy after changing them.

### An API reports a missing profile or account table

The remote migrations did not run against the same D1 database bound to the Pages project. Confirm the binding name is `DB`, the selected database is `spectropy-crm-db`, and `npm run db:remote` reports both `0002_superadmin_profile.sql` and `0003_user_accounts.sql` applied.

### The site works locally but not on Cloudflare

Local settings in `.dev.vars` do not transfer to Cloudflare. Check the Production D1 binding and Production variables/secrets in the Pages dashboard. Also confirm the latest deployment is from branch `main`.

## If you want help doing this together

The currently shared browser page is the local CRM, not a signed-in GitHub or Cloudflare dashboard. I can guide or carry out the non-secret steps after you choose the GitHub repository name and confirm whether it should be private. You must personally complete GitHub/Cloudflare sign-in, any two-factor approval, and enter production secrets into Cloudflare. Never send those secrets to me.

This guide covers the current Super Admin and team-account flow. Production migrations and deployment have not been performed as part of the local implementation work. Before using real customer data, confirm the correct Cloudflare account and D1 database, back up D1, and apply migrations only when you are ready to release the updated code.
