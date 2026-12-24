# Cost watch: staying at $0

**Rule:** the budget is $0. When usage passes a 🟡 threshold, open a GitHub issue labelled `cost-flag` and tell the hub owners. At 🔴, a decision is needed (optimize, accept degradation, or approve spend). Never upgrade silently.

Limits change, so re-check them against the providers' pricing pages at every review. _Last checked: 2026-12-19 (Supabase and GitHub Pages: 2026-12-24)._

| Service                                                  | Free limit                                                                  | 🟡 Flag at           | 🔴 Decide at   | What happens at the limit                                | Where to check                                   |
| -------------------------------------------------------- | --------------------------------------------------------------------------- | -------------------- | -------------- | -------------------------------------------------------- | ------------------------------------------------ |
| Supabase DB size                                         | 500 MB per project                                                          | 300 MB               | 425 MB         | Database becomes read-only                               | Supabase dashboard → Usage                       |
| Supabase file storage (profile photos, about 20 KB each) | 1 GB                                                                        | 600 MB               | 850 MB         | Uploads fail                                             | Dashboard → Usage                                |
| Supabase egress                                          | 5 GB/month                                                                  | 3 GB                 | 4.25 GB        | Service restricted                                       | Dashboard → Usage                                |
| Supabase monthly active users                            | 50,000                                                                      | n/a for us           | n/a            | n/a                                                      | Dashboard → Usage                                |
| Supabase inactivity pause                                | Paused after about 7 days with low activity                                 | Database watch fails | Project paused | App down until it's restored by hand                     | Actions → Database watch                         |
| Supabase projects                                        | 2 (dev + prod)                                                              | n/a                  | Need a third   | Can't create more                                        | n/a                                              |
| Gmail SMTP (sign-in codes)                               | About 500 recipients/day                                                    | 200/day              | 400/day        | Codes not delivered                                      | Gmail sent folder / Supabase auth logs           |
| GitHub Pages traffic                                     | 100 GB/month (soft limit)                                                   | 60 GB                | 85 GB          | GitHub may ask us to reduce it, or stop serving the site | No built-in report; watch for emails from GitHub |
| GitHub Pages site size                                   | 1 GB                                                                        | 600 MB               | 850 MB         | Deploy fails                                             | Build output                                     |
| GitHub Actions                                           | Unlimited for public repos; **2,000 min/month for the private backup repo** | 1,000 min            | 1,700 min      | Backup job stops                                         | GitHub → Settings → Billing                      |
| Supabase Edge Functions                                  | 500k invocations/month                                                      | 250k                 | 400k           | Functions throttled                                      | Dashboard → Usage                                |

## Known extra costs if a feature is turned on

| Feature                                         | Approximate cost                                      | Status                  |
| ----------------------------------------------- | ----------------------------------------------------- | ----------------------- |
| WhatsApp sign-in codes                          | About $0.005 per message (Israel), plus provider fees | Deferred (open topic 4) |
| Supabase Pro (backups, no pause, bigger limits) | $25/month per project                                 | Not approved            |
| Custom domain                                   | About $10–15/year                                     | Not approved            |
| App-store presence (iOS)                        | $99/year                                              | Not planned             |

## Automation

The **Database watch** workflow (`.github/workflows/database-watch.yml`) runs four times a day. For
each Supabase project it:

- sends a few database requests, so the project isn't paused for inactivity. Supabase says a few
  requests a day is typically enough;
- compares the database and file sizes with the 🟡 and 🔴 columns above;
- opens an issue labelled `cost-flag` when a threshold is passed or the database doesn't answer.
  While that issue is open, the same problem isn't reported again.

It needs no secret: `public.hub_usage()` returns only two totals and is open to visitors on purpose.
A new project is included as soon as it's in `hub/src/backend.ts` and has our migrations.
If you change a threshold here, change it in `scripts/watch-database.mjs` too.

**Still checked by hand, once a month:** Supabase egress (traffic) and the number of emails sent.
Reading those automatically would need a key with access to the whole Supabase account.

**What could stop it:** GitHub turns off scheduled workflows after 60 days without activity in the
repo. Turn it back on under Actions → Database watch → Enable workflow. As a second safety net,
Supabase emails the project's owner about a week before pausing, so someone must read that mailbox.
