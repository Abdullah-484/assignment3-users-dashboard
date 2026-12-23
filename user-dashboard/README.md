# PeopleHub — User Directory

A responsive, single-page user dashboard. Open this folder in VS Code, then run `index.html` with Live Server. Internet access is needed.

The directory uses the existing `managed_users` table. It loads published fictional sample profiles for guests. All metrics are calculated from these records, not hardcoded. Search, filter, sort, switch layout, and open a profile without signing in.

Authorized administrators can create, edit and delete directory profiles and upload pictures. New profiles are private by default; publish only fictional demonstration data. These records are directory contacts, not authentication accounts. The existing database access policies and administrator allowlist control authorization.

Sign in using the existing administrator email and dashboard password. If you have not set a password, use **Set or reset password** from the login dialog, or the email sign-in link followed by **Account → Set or change password**. Use a permitted Live Server redirect address in authentication settings.

The public project key is in script.js. Never put a password, service-role key or other privileged secret in the frontend. Do not publish real contact information. This folder is independent of the earlier dashboard layouts.
