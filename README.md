# PeopleHub — Assignment 3 (Supabase)
A real cloud-connected user management dashboard, made with basic HTML, CSS and JavaScript. No React, Node.js, or local SQL server required.

## Run in VS Code
1. Download or clone the private GitHub repository, or extract the ZIP.
2. Open this folder in VS Code. Install the **Live Server** extension if needed.
3. Right-click `index.html` → **Open with Live Server**. Keep the server running at port 5500 (http://127.0.0.1:5500 or http://localhost:5500).
4. The user dashboard opens immediately; no login needed to view the fictional sample profiles. Optional: to add, edit or delete, click **Add user** (or **Admin access**) and enter the authorized Supabase account email and press **Send sign-in link**. Check your inbox/spam; open the link on the same computer, in the same browser, with Live Server running. The project administrator invitation has already been created.
5. Once verified, click **Add user** and enter a name, email, city, phone, and optional photo. Save. The public-directory checkbox is optional; keep it unchecked for personal information.
6. Refresh the page, open a second tab, or open Supabase Table Editor > `managed_users` to see that the record persists.
7. Edit or delete a record; open Storage > `dashboard-avatars` to see uploaded profile pictures.

Supabase's built-in email service has rate limits. Wait before requesting another link. This project uses a magic link, not a password. Use the approved account only; no public self-signups. If you open a link before Live Server is running, start the server and request a fresh link. The initial invitation is optional if a new sign-in link works.

## Database
- `managed_users`: actual cloud data: name, email, phone, location, picture path and created time.
- `dashboard_admins`: authorization allowlist for the approved Auth user.
- `dashboard-avatars`: private Storage bucket for JPEG, PNG and WebP files, up to 5 MB.
- Realtime: PostgreSQL change subscription refreshes the directory across tabs.
- Row level security: anyone may read explicitly published fictional/demo profiles, but only approved authenticated administrators may write records or upload images. New records are private by default. Only a public publishable key is in config.js.
- Eight initial fictional example records have external sample portrait URLs in the database. Newly uploaded pictures are stored in Supabase Storage; those are served with expiring signed URLs.
- The previous read-only table is preserved to avoid breaking the old version.

## Files
- index.html — direct dashboard, optional administrator verification, forms
- style.css — responsive layout
- script.js — Auth, CRUD, search, storage, live refresh
- config.js — public Supabase project connection
- database.sql — reproducible v2 migration (already applied; do not rerun)
- direct-dashboard.sql — public demo read-only migration (already applied; do not rerun)
- legacy-database.sql — prior sample-data schema, for a fresh project only

## Links
- Supabase: https://supabase.com/dashboard/project/jvpclfmkzqdiwvaefiwm
- GitHub: https://github.com/Abdullah-484/assignment3-users-dashboard

The GitHub repository is private. GitHub Pages is unavailable for that private repository on the current free plan; use VS Code Live Server for the demonstration. Do not make the repository public without permission.

## Viva
CRUD means Create, Read, Update, Delete. HTML provides structure, CSS makes the interface, JavaScript sends authenticated requests to the Supabase cloud. The database stores records permanently even when the tab is closed. Supabase Storage keeps uploaded images, and Supabase Auth checks the administrator's identity.
