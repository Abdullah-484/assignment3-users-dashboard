# Web Technology — Assignment 3: Supabase Users Dashboard

A basic users dashboard using HTML, CSS, JavaScript, and a real online Supabase database. No React or npm is required.

## Run the completed assignment in VS Code

1. ZIP extract karein.
2. VS Code > File > Open Folder > assignment3-supabase select karein.
3. Live Server extension install karein (agar pehle se nahi hai).
4. index.html par right-click > Open with Live Server.
5. Browser mein dashboard open hoga. Internet required hai because records are loaded directly from Supabase.
6. The top-right status shows "Supabase connected" when the live database responds. No local demo data is used.

## Real online database — already configured

- Supabase project: assignment3-users-dashboard
- Project dashboard: https://supabase.com/dashboard/project/jvpclfmkzqdiwvaefiwm
- Table: public.dashboard_users
- Table editor: https://supabase.com/dashboard/project/jvpclfmkzqdiwvaefiwm/editor/17656?schema=public
- Eight fictional sample contacts have already been inserted.
- config.js already contains the project's public API connection details.

To demonstrate database integration, open the Table Editor in Supabase, modify a sample contact's name or city, and click Refresh in the website. The changed record should appear. Restore the original record after the demonstration if desired.

The SQL file is an optional backup/setup script for a new project, not a local database. Do not run it again in the existing project just to view users.

## Files

- index.html — dashboard layout and user-card template
- style.css — responsive layout and appearance
- config.js — actual Supabase Project URL and public publishable key
- script.js — gets live user data using fetch(), creates user cards, handles search and profile buttons
- database.sql — database schema, read-only access policy and seed records
- images/ — local sample portraits

## Viva explanation

JavaScript uses fetch() to send a GET request to the live Supabase REST API, then response.json() parses the returned data. Each database record is displayed using an HTML template. CSS Grid provides four cards per row at desktop widths. Search and favorites are handled using simple JavaScript. A native HTML dialog displays the profile.

The database allows public read-only access to fictional demonstration contacts, protected by Row Level Security. Do not store real private personal information in this table. Login/signup and website CRUD are not included because those were not specified in the classroom screenshot. Favorites are temporary and reset on refresh. Portraits are from https://randomuser.me/; names and details are fictional and do not identify the pictured people.

Supabase project is on the Free plan; it may become paused after inactivity. Resume it from the Supabase dashboard if necessary. The database password is not required for this website and is not stored in the code.

Documentation: https://supabase.com/docs/guides/api/creating-routes
