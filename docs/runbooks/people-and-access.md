# People and access: who can sign in

Until the admin screens exist (roadmap, P1), hub owners manage people in the Supabase dashboard
→ **SQL Editor** of the right project. Never put real emails in the repo, issues or chat logs:
type them only into the SQL Editor.

## One-time project setup

Done once per Supabase project (dev now, prod later):

1. **Expose the hub schema:** Project Settings → Data API → Exposed schemas → add `hub`, Save.
   Check from a terminal that it took effect (expect `permission denied for schema hub`, not
   `Invalid schema: hub`):
   `curl -H "apikey: <publishable key>" -H "Accept-Profile: hub" https://<ref>.supabase.co/rest/v1/profiles`.
   If it still says "Invalid schema", the saved setting didn't reach the Data API service (seen on
   2026-12-21; a project restart didn't help): untick `hub`, Save, tick it again, Save.
2. **Email codes instead of links:** Authentication → Emails → Templates. In both **Confirm
   signup** and **Magic link**, make the body show the code, for example:

   ```html
   <h2>קוד הכניסה שלך לזיקים שלנו · Your Our Zikim sign-in code</h2>
   <p style="font-size: 28px; letter-spacing: 4px"><strong>{{ .Token }}</strong></p>
   <p>הקוד תקף לזמן קצר. אם לא ביקשת אותו, אפשר להתעלם מההודעה.</p>
   <p>The code expires soon. If you didn't ask for it, you can ignore this email.</p>
   ```

3. **Sender (before the hackathon):** Authentication → Emails → SMTP settings, using the dedicated
   Gmail account and its app password (ADR 0004). Supabase's built-in sender only allows a few
   emails per hour: fine for testing, not for an event.

## Let someone sign in

```sql
insert into hub.allowed_identities (email, display_name)
values ('person@example.com', 'First name or nickname');
```

They can now sign in with an email code. Their profile is created at their first sign-in, with
this display name. People can't change their own name (the hub isn't anonymous, and nobody should
be able to pose as someone else); only hub owners can, as below.

## Change someone's name

Update both places, so a future re-registration gets the same name:

```sql
update hub.allowed_identities set display_name = 'New name' where email = 'person@example.com';
update hub.profiles set display_name = 'New name'
where id = (select id from auth.users where email = 'person@example.com');
```

They see the new name the next time the hub loads.

## Make someone a hub owner or admin

They must have signed in once (so their profile exists).

```sql
insert into hub.hub_admins (user_id, level)
select id, 'owner'  -- or 'admin'
from auth.users
where email = 'person@example.com';
```

Owners can then grant and revoke `admin` (not `owner`) through the app once the admin screens
exist.

## Make someone the admin of one sub-app

```sql
insert into hub.app_admins (app_slug, user_id)
select 'sdk-tour', id from auth.users where email = 'person@example.com';
```

## Remove someone

```sql
delete from auth.users where email = 'person@example.com';  -- signs them out everywhere, removes their profile
delete from hub.allowed_identities where email = 'person@example.com';  -- stops them signing in again
```

## Test accounts (dev project only)

```
node scripts/seed-dev-test-users.mjs
```

Creates or refreshes `tester1@example.test` (a hub admin), `tester2`, `tester3` and
`testchild@example.test` (a child profile), all with one shared password kept in the git-ignored
`supabase/.dev-test-password` (created on the first run). The script refuses to run unless the
linked project is the dev project. Hand the password to participants in person.

## Check the access rules still hold

After any change to the hub tables, from the repo root, against the **dev** project only:

```
npx supabase db query --remote --yes -f supabase/tests/hub_rls_check.sql
npx supabase db advisors --remote
```

The first prints nothing on success and stops with the failed check's message otherwise.
