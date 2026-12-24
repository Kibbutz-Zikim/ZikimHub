# People and access: who can sign in

Hub admins manage people in the hub itself: the **People** app on the home screen (ADR 0016) adds,
renames and removes people, marks developers, chooses who manages which app, sets charge approval and
numbers, and lets owners grant hub admin. Never put real emails or charge numbers in the repo, issues
or chat logs.

The SQL below is for what the app can't do (the first owner) and for emergencies. Run it in the
Supabase dashboard → **SQL Editor** of the right project.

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
   <div dir="rtl">
     <h2>קוד הכניסה שלך לזיקים שלנו</h2>
     <p style="font-size: 28px; letter-spacing: 4px"><strong dir="ltr">{{ .Token }}</strong></p>
     <p>הקוד תקף לזמן קצר. אם לא ביקשת אותו, אפשר להתעלם מההודעה.</p>
   </div>
   <p>Your Our Zikim sign-in code. It expires soon. If you didn't ask for it, ignore this email.</p>
   ```

3. **Sender** (working on dev since 2026-12-24): Authentication → Emails → SMTP settings. Host
   `smtp.gmail.com`, port `465`, username and sender email both the full mailbox address, and the
   mailbox's Google app password without spaces (ADR 0004). Changing the mailbox's normal password
   cancels the app password, and codes stop until a new one is entered here. The app says "code
   sent" even when sending fails, on purpose: look for the real error in Logs → Auth. Supabase's built-in sender only allows a few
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

Use the People app, or:

```sql
update hub.allowed_identities set display_name = 'New name' where email = 'person@example.com';
```

Their profile follows by itself. They see the new name the next time the hub loads.

## Make someone a hub owner or admin

They must have signed in once (so their profile exists).

```sql
insert into hub.hub_admins (user_id, level)
select id, 'owner'  -- or 'admin'
from auth.users
where email = 'person@example.com';
```

Owners grant and revoke `admin` (not `owner`) in the People app.

## Make someone the admin of one sub-app

Use the People app: **Edit** → **Apps they manage**. It lists the apps that are
part of the hub. For an app that isn't in it yet, such as one still being built:

```sql
insert into hub.app_admins (app_slug, user_id)
select 'sdk-tour', id from auth.users where email = 'person@example.com';
```

## Charge approval and numbers

In the People app, when adding or editing someone (ADR 0018):

- **Charge approval** and the **charge number**. If someone else has the number, you see who and
  confirm that they share it.
- **Can see charge numbers**, for the few who collect charges. They see the numbers of everyone
  approved. It is separate from managing an app, so whoever runs the pub usually needs both.

**In the dev project, use made-up numbers only.** Participants share the test accounts, and an app may
need one of them to have this permission.

## Phone numbers

Optional (ADR 0020). The person sets theirs in their profile, or a hub admin does it in the People app
after the person's first sign-in. Hub admins can see them, and so can the admins of an app the person has
used. **In the dev project, use made-up
numbers only**, for the same reason as above. Removing someone deletes their number too.

## Remove someone

Use the People app, which also deletes their photo, or:

```sql
delete from hub.allowed_identities where email = 'person@example.com';  -- also deletes their account
```

## Sign in without an email (dev project only)

While the email sender isn't set up, someone with Supabase CLI access can create a one-time code:

```
node scripts/dev-sign-in-code.mjs person@example.com
```

The person must already be on the list. In the hub they enter their email, press **"I already have a
code"** and type it. It works once, within an hour. Treat it like a password.

## Test accounts (dev project only)

```
node scripts/seed-dev-test-users.mjs
```

Creates or refreshes `tester1@example.test`, `tester2`, `tester3` (developers) and
`testchild@example.test` (a child profile), all with one shared password kept in the git-ignored
`supabase/.dev-test-password` (created on the first run). The script refuses to run unless the
linked project is the dev project. Hand the password to participants in person.

They are never hub admins: the password is shared, and hub admins can read every email. To let a
participant try their app's admin features, make a test account the admin of that one app (above).

## Check the access rules still hold

After any change to the hub tables, from the repo root, against the **dev** project only:

```
npx supabase db query --remote --yes -f supabase/tests/hub_rls_check.sql
npx supabase db advisors --remote
```

The first prints nothing on success and stops with the failed check's message otherwise.
