# Cost watch: staying at $0

**Rule:** the budget is $0. When usage passes a 🟡 threshold, open a GitHub issue labelled `cost-flag` and tell the hub owners. At 🔴, a decision is needed (optimize, accept degradation, or approve spend). Never upgrade silently.

Limits change, so re-check them against the providers' pricing pages at every review. _Last checked: 2026-12-19 (Supabase and GitHub Pages: 2026-12-24)._

| Service                                                  | Free limit                                                                  | 🟡 Flag at           | 🔴 Decide at   | What happens at the limit                                                 | Where to check                                   |
| -------------------------------------------------------- | --------------------------------------------------------------------------- | -------------------- | -------------- | ------------------------------------------------------------------------- | ------------------------------------------------ |
| Supabase DB size                                         | 500 MB, added up over all projects in the organization                      | 300 MB               | 425 MB         | Grace period, then requests are blocked ([below](#past-a-supabase-limit)) | Supabase dashboard → Usage                       |
| Supabase file storage (profile photos, about 20 KB each) | 1 GB                                                                        | 600 MB               | 850 MB         | Grace period, then requests are blocked ([below](#past-a-supabase-limit)) | Dashboard → Usage                                |
| Supabase egress                                          | 5 GB/month, plus 5 GB served from cache                                     | 3 GB                 | 4.25 GB        | Grace period, then requests are blocked ([below](#past-a-supabase-limit)) | Dashboard → Usage                                |
| Supabase monthly active users                            | 50,000                                                                      | n/a for us           | n/a            | n/a                                                                       | Dashboard → Usage                                |
| Supabase inactivity pause                                | Paused after about 7 days with low activity                                 | Database watch fails | Project paused | App down until it's restored by hand                                      | Actions → Database watch                         |
| Supabase projects                                        | 2 (dev + prod)                                                              | n/a                  | Need a third   | Can't create more                                                         | n/a                                              |
| Gmail SMTP (sign-in codes)                               | About 500 recipients/day                                                    | 200/day              | 400/day        | Codes not delivered                                                       | Gmail sent folder / Supabase auth logs           |
| GitHub Pages traffic                                     | 100 GB/month (soft limit)                                                   | 60 GB                | 85 GB          | GitHub may ask us to reduce it, or stop serving the site                  | No built-in report; watch for emails from GitHub |
| GitHub Pages site size                                   | 1 GB                                                                        | 600 MB               | 850 MB         | Deploy fails                                                              | Build output                                     |
| GitHub Actions                                           | Unlimited for public repos; **2,000 min/month for the private backup repo** | 1,000 min            | 1,700 min      | Backup job stops                                                          | GitHub → Settings → Billing                      |
| Supabase Edge Functions                                  | 500k invocations/month                                                      | 250k                 | 400k           | Functions throttled                                                       | Dashboard → Usage                                |

## Known extra costs if a feature is turned on

| Feature                                         | Approximate cost                                        | Status                  |
| ----------------------------------------------- | ------------------------------------------------------- | ----------------------- |
| WhatsApp sign-in codes                          | About $0.005 per message (Israel), plus provider fees   | Deferred (open topic 4) |
| Supabase Pro (backups, no pause, bigger limits) | $25/month per organization, about $35 with two projects | Not approved            |
| Custom domain                                   | About $10–15/year                                       | Not approved            |
| App-store presence (iOS)                        | $99/year                                                | Not planned             |

## Past a Supabase limit

- Supabase notifies us and gives a grace period of unstated length. After that it can answer every
  request with an error (HTTP 402), **for all projects in the organization**.
- Deleting data doesn't help at once: sizes are averaged over the billing month. The block ends with
  the next billing month, or right away after upgrading.
- Because of this, the residents' database should be in **its own Supabase organization**. Otherwise a
  test app that uses too much could take the residents' app down.

## Pictures and video

Files don't count toward the 500 MB database. They have their own limits, and traffic counts too.
Sub-apps can't upload anything yet (issue #11). Rough numbers:

| Free limit         | Pictures shrunk to 200 KB | Phone video, about 100 MB a minute |
| ------------------ | ------------------------- | ---------------------------------- |
| 1 GB of files      | About 5,000 pictures      | About 10 minutes in total          |
| 5 GB traffic/month | About 25,000 views        | About 50 views of one minute       |
| 50 MB per file     | Fine                      | Too small for one minute           |

Recommended when we build uploads:

- **Pictures:** shrink them on the phone before uploading, as profile photos already are
  (`hub/src/profile/resizeImage.ts`), with a maximum per app.
- **Video:** links only, for example an unlisted YouTube video. Anyone with the link can watch, so not
  for private videos or videos of children.
- **If pictures become popular:** Supabase Pro includes 100 GB of files and 250 GB of traffic, with a
  spending cap that is on by default. That needs the owners' approval first.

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
