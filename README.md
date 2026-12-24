# SkillTrack — User Management Dashboard

A responsive single-page React dashboard for managing user profiles, contact details, skills and training. The application connects to the existing Supabase project; it does not use hardcoded employee records or local storage as its database.

## Run in VS Code

1. Install Node.js 22 LTS (or a newer supported LTS release).
2. Open this project folder in VS Code.
3. Open Terminal → New Terminal and run:

```bash
npm install
npm run dev
```

4. Open the local URL Vite prints (normally http://localhost:5173).
5. Guest mode displays public demonstration profiles. Select **Admin sign in** and use your existing authorized Supabase application email and password to manage records.

If the password is not set, enter your email and select **Set or reset password**. Keep the dev server running while following the email link. Do not share passwords in code or chat.

## Assignment concepts

- **React components:** `App`, `UserCard`, `UserForm`, `Profile` and `TrainingCard`.
- **State:** `useState` stores the currently fetched profiles, form values, filters and dialog state.
- **Effects:** `useEffect` fetches live data, checks the signed-in account and listens for database changes.
- **ID:** The database generates a unique integer primary key for each user.
- **React key:** `filtered.map(user => <UserCard key={user.id} ... />)` associates each rendered card with the user's stable database ID.
- **CRUD:** Create uses `insert()`; read uses `select()`; update targets the selected ID with `update().eq("id", id)`; delete calls an atomic database function, which also removes linked training only after confirmation.
- **Profile photo:** Choose a local JPG, PNG or WebP. A compressed 320 × 320 JPEG is stored in the existing text field `avatar_url` when saved; it follows the profile's database access rules.
- **Privacy:** Only authorized administrators can write records. New profiles are private by default. Only fictional demo data should be marked public.
- **Realtime:** Both profile and training tables are in Supabase's Realtime publication. The React app subscribes to changes and also refreshes periodically (20 seconds) and on window focus.

## Database

| Table | Purpose |
| --- | --- |
| education_staff | User ID, name, role, department, competency, skills, photo, email, phone, location, public/private status |
| education_goals | Training title, progress, description, deadline and foreign key staff_id referencing the user's ID |
| dashboard_admins | Authorized Supabase Auth administrator UUIDs |

The existing database has already been configured. The client connection is in `src/supabase.js` and uses only the public/publishable key. The database's Row Level Security policies, not the React interface, enforce permissions.

To see records: Supabase Dashboard → Table Editor → education_staff.

## Project structure

```text
index.html         React mount point
package.json        Dependencies and Vite commands
package-lock.json   Reproducible dependency versions
vite.config.js      Build configuration
src/main.jsx        React entry point
src/App.jsx         Components, state, UI and events
src/supabase.js     Supabase connection and CRUD functions
src/style.css      Responsive dashboard styling
```

To generate a deployable static bundle run `npm run build`. The output is `dist/`. For GitHub Pages, deploy that built output rather than the uncompiled React source files. This repository stores the source project.
