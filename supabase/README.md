# Database

- `migrations/`: every change to the database, in order. Never edit one that's already applied; add a new one.
- `tests/`: checks that the access rules hold.
- `scripts/`: SQL for the development project (test accounts, sign-in codes).

## Checking a change

```
pnpm check:db
```

This applies all migrations to a temporary database and checks the access rules. It takes a few
seconds, needs no Docker and never touches a real project. CI runs it on every pull request.

| File                        | What it checks                                                                                                                             |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `tests/structure_check.sql` | Rules for every table, view and function, including new ones: access rules on, nothing open to visitors, no emails or phones in new places |
| `tests/hub_rls_check.sql`   | What a member, a child, an app admin, a hub admin, an owner and a visitor can and can't do                                                 |
| `tests/supabase_stub.sql`   | Not a check: a small stand-in for the parts of Supabase our migrations use                                                                 |

**Added a table or a rule?** Add to `hub_rls_check.sql` who may do what, and above all who may not.

The temporary database isn't a full Supabase project. After applying a migration to the development
project, run both checks there too (the commands are at the top of each file).
