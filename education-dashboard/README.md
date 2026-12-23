# SkillTrack — Employee Learning & Development

An original staff-training dashboard inspired by the provided education-dashboard reference. Built with plain HTML, CSS and JavaScript, not React. The older contacts dashboard is preserved in the repository root.

## How to run
1. Download the repository ZIP and extract it.
2. Open the `education-dashboard` folder in VS Code.
3. Install the **Live Server** extension (if not already installed).
4. Right-click `index.html` and choose **Open with Live Server**. Use port 5500.
5. The dashboard opens immediately. No login is required to view the fictional example profiles.
6. Use Overview for live training metrics, Employees for profiles and skills, Training goals for the development board, Achievements for completed goals, and Reports for departmental summaries and CSV export.

## Show that the database is real
The app loads staff and learning goals using Supabase SELECT queries every time it opens or when Refresh is clicked. The original seed contains eight fictional staff records and 24 learning goals. Totals change as training is assigned in the connected project's `education_staff` and `education_goals` tables. In the Supabase Table Editor, change a fictional goal's progress to 100 and refresh the dashboard; it moves from In progress to Completed.

To assign training or change progress, select Admin sign in and use the already-authorized email and password. If a password has not been set, enter the email and choose Email me a sign-in link. Open the link while the same Live Server address is running, then choose Account → Set or change password. Alternatively use Set or reset password for the recovery flow. Once you've saved a unique password (at least 12 characters), sign in using email/password. Do not enter your password in the code or share it. Only the approved administrator can save changes. New goals are private unless the fictional-data checkbox is selected.

## Dashboard purpose
SkillTrack is a staff learning and development portal, not a payroll or attendance system. It helps a learning manager review employee skill levels, assign training resources, track due dates and completion, and evaluate performance by department. Reports are computed from the current records visible to the signed-in role. Guest access is read-only and limited to fictional public records. The existing database and private repository are unchanged.

## Files
- index.html — structure of the dashboard, detail and admin forms.
- style.css — original responsive design, team rows, cards and progress bars.
- script.js — contains the public project URL and publishable key, loads data, calculates totals, filters, displays details and saves authorized changes.
- database.sql — the education table schema and fictional sample rows, already applied to your project. No need to run again.

## Database security
RLS allows visitors to read only explicitly published fictional data. Only the pre-existing approved administrator (via `dashboard_admins`) may insert or update new education goals. Personal data is not in these sample records. The original contacts tables remain untouched. The GitHub repository remains private.

For a fresh project only, create the dashboard_admins allowlist table with user_id referencing auth.users(id); enable RLS, grant authenticated SELECT, and permit users to read only their own row. Add the chosen Auth user UUID to this table as the project owner. Then run database.sql and set the correct public project URL and key at the top of script.js. In Auth URL Configuration, allow http://127.0.0.1:5500/** and http://localhost:5500/** for local sign-in.

Reference for general dashboard functionality: https://dribbble.com/shots/19781308-Staff-Education-Admin-Dashboard-Analytics-UX-UI-user-panel
