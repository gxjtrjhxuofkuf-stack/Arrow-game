ARROW ESCAPE LIVE ANALYTICS SETUP

1) Create a free Supabase project.
2) In Supabase > SQL Editor, run SUPABASE_SETUP.sql.
3) In Authentication > Users, create your admin account. Copy that user's UUID.
4) In SQL Editor run: insert into public.arrow_admins(user_id) values ('PASTE-USER-UUID-HERE');
5) Copy Project URL and anon/public key from Project Settings > API.
6) Edit public/supabase-config.json and replace both placeholders. NEVER put the service_role/secret key here.
7) Build the Vite project. Upload the CONTENTS of dist/ as an HTML5 game on itch.io.
8) Host public/live-admin.html and public/supabase-config.json together on a private-to-you admin website (e.g. a separate GitHub Pages repo). Open live-admin.html there and sign in.

Important:
- Analytics requires internet. Gameplay still works if Supabase is unavailable.
- Online means a heartbeat was received in the last 90 seconds; it is an estimate, not a perfect live count.
- Today/total count browser sessions, not verified unique people. Players can clear browser storage or use multiple devices.
- The admin page must be hosted somewhere separate from the itch.io game page; itch.io does not provide a private /admin route for HTML5 uploads.
- Never share the Supabase service_role key. The SQL uses a restricted RPC for game heartbeats and admin-only stats.
