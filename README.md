# Web Technology Assignment 3 — Users Dashboard

HTML, CSS and JavaScript dashboard connected to a real online Supabase PostgreSQL database. No React or Firebase is required.

## Run in VS Code

1. Download ZIP from the green Code button or clone this private repository.
2. Open the project folder in VS Code.
3. Install the Live Server extension if needed.
4. Right-click index.html and select Open with Live Server.
5. Keep internet connected. The top-right status will show **Supabase connected** when the eight live rows are loaded.

## Files in this repository

- index.html — complete standalone dashboard, including HTML, CSS, JavaScript, public API configuration and embedded sample portrait assets. No extra files or npm are required.
- database.sql — optional backup of the Supabase schema, public read-only permissions and eight fictional sample records. Do not run it again merely to view users.

## Real database

- Project: assignment3-users-dashboard (Free plan)
- [Supabase dashboard](https://supabase.com/dashboard/project/jvpclfmkzqdiwvaefiwm)
- Table: public.dashboard_users
- [Table editor](https://supabase.com/dashboard/project/jvpclfmkzqdiwvaefiwm/editor/17656?schema=public)

The dashboard retrieves online records via the Supabase REST API and JavaScript fetch(). Search, View Profile, Favorites and Refresh work in the browser. There is no local fallback dataset: only the portrait assets are embedded. The database is secured with RLS and public read-only access to fictional classroom demo contact information. Do not store private personal data in this public-read table. The app does not include authentication or CRUD from the dashboard; you can edit records using Supabase's Table Editor. Favorites reset on reload. The database project must be active and an internet connection is required.

To demonstrate live integration, change a fictional contact's city in Table Editor, click Refresh in the dashboard, and restore the original value afterward.

Portrait source: https://randomuser.me/ (fictional names and contact details do not identify the people shown). The original downloaded ZIP uses separate source files and image files; this repository uses a portable standalone HTML version.
