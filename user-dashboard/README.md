# PeopleDesk — Admin Users Dashboard

One responsive page with a user directory, contact cards, summary metrics, filters, and profile management. Open the folder in VS Code and run index.html using Live Server. Internet access is required for database access and linked profile photos.

The application connects to the existing managed_users table. Guest access displays published fictional sample profiles. New user profiles are private by default. These are directory contacts, not separate login accounts. Only authorized administrators can create, edit, delete or upload profile pictures under the existing database policies.

Sign in with the dashboard administrator's existing email and password. Use the password reset flow if you have not set a password, then sign in with email and password. Use an allowlisted Live Server redirect if email recovery is needed. No password or privileged database key is stored in the code. Do not publish real contact information to the public demo directory.

The dashboard is deliberately a single HTML page; the sidebar and toolbar apply filters to the same directory, and profile management uses dialogs. No changes to existing database tables or policies are required.
