# SkillTrack

A React dashboard for viewing and managing team profiles and training.

## Run
```bash
npm install
npm run dev
```
On Windows PowerShell, use `npm.cmd install` and `npm.cmd run dev` if needed.

## Pages
- Dashboard: department totals and learning progress.
- User directory: search, profile details and user CRUD.
- Training board: view, assign, update and delete learning records.

## Data
The app uses the existing Supabase database with realtime updates. Visitors can view public profiles. Only authorized administrators can write or view private profiles. React lists use the database ID as their key. Published example profiles use fictional contact details.
