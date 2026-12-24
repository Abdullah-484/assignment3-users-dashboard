# SkillTrack

A React user management dashboard with profile cards, user details, training records, search, filters and Supabase.

## Start the project

```bash
npm install
npm run dev
```

On Windows PowerShell, use `npm.cmd install` and `npm.cmd run dev` if script execution is disabled. Open the local address shown in the terminal.

## Structure

- `src/App.jsx` — dashboard layout and state
- `src/components/` — profile, training and account components
- `src/App.css` — dashboard styling
- `src/index.css` — global styling
- `src/supabase.js` — database operations
- `src/assets/` and `public/` — application assets

## Database and access

Supabase generates each user's unique ID. React uses this ID as the key when displaying the cards. The public directory displays fictional published profiles. An authorized administrator can sign in to add, update and delete profiles, change pictures, and manage training. Database policies restrict writes and private records. No administrator password or private service key is included.
