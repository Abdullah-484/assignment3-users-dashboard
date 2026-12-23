# SkillTrack — Team Learning

An original staff-training dashboard inspired by the provided education-dashboard reference. Built with plain HTML, CSS and JavaScript, not React. The older contacts dashboard is preserved in the repository root.

## How to run
1. Download the repository ZIP and extract it.
2. Open the `education-dashboard` folder in VS Code.
3. Install the **Live Server** extension (if not already installed).
4. Right-click `index.html` and choose **Open with Live Server**. Use port 5500.
5. The dashboard opens immediately. No login is required to view the fictional example profiles.
6. Select a team, search staff or goals, and click a learning card to see its details.

## Show that the database is real
The app loads staff and learning goals using Supabase SELECT queries every time it opens or when Refresh is clicked. There are eight fictional staff records and 24 learning goals in the connected project's `education_staff` and `education_goals` tables. In the Supabase Table Editor, change a fictional goal's progress to 100 and refresh the dashboard; it moves from In progress to Completed.

To change or assign goals, choose Manage access and use the email already authorized for this project. The first time, enter that email and select **Set or reset password**. Keep Live Server running, open the email link and choose a unique password (at least 12 characters). From then on use email and password to sign in. Passwords are never stored in the project source. Only the approved administrator can save changes. New goals are private unless the fictional-demo checkbox is selected.

## Files
- index.html — structure of the dashboard, detail and admin forms.
- style.css — original responsive design, team rows, cards and progress bars.
- script.js — contains the public project URL and publishable key, loads data, calculates totals, filters, displays details and saves authorized changes.
- database.sql — the education table schema and fictional sample rows, already applied to your project. No need to run again.

## Database security
RLS allows visitors to read only explicitly published fictional data. Only the pre-existing approved administrator (via `dashboard_admins`) may insert or update new education goals. Personal data is not in these sample records. The original contacts tables remain untouched. The GitHub repository remains private.

For a fresh project only, create the dashboard_admins allowlist table with user_id referencing auth.users(id); enable RLS, grant authenticated SELECT, and permit users to read only their own row. Add the chosen Auth user UUID to this table as the project owner. Then run database.sql and set the correct public project URL and key at the top of script.js. In Auth URL Configuration, allow http://127.0.0.1:5500/** and http://localhost:5500/** for local sign-in.

Reference for general dashboard functionality: https://dribbble.com/shots/19781308-Staff-Education-Admin-Dashboard-Analytics-UX-UI-user-panel
