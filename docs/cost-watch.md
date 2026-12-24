# Cost watch: staying at $0

**Rule:** the budget is $0. When usage passes a 🟡 threshold, open a GitHub issue labelled `cost-flag` and tell the hub owners. At 🔴, a decision is needed (optimize, accept degradation, or approve spend). Never upgrade silently.

Limits change, so re-check them against the providers' pricing pages at every review. _Last checked: 2026-12-19._

| Service                                                  | Free limit                                                                  | 🟡 Flag at           | 🔴 Decide at   | What happens at the limit                                | Where to check                                   |
| -------------------------------------------------------- | --------------------------------------------------------------------------- | -------------------- | -------------- | -------------------------------------------------------- | ------------------------------------------------ |
| Supabase DB size                                         | 500 MB per project                                                          | 300 MB               | 425 MB         | Database becomes read-only                               | Supabase dashboard → Usage                       |
| Supabase file storage (profile photos, about 20 KB each) | 1 GB                                                                        | 600 MB               | 850 MB         | Uploads fail                                             | Dashboard → Usage                                |
| Supabase egress                                          | 5 GB/month                                                                  | 3 GB                 | 4.25 GB        | Service restricted                                       | Dashboard → Usage                                |
| Supabase monthly active users                            | 50,000                                                                      | n/a for us           | n/a            | n/a                                                      | Dashboard → Usage                                |
| Supabase inactivity pause                                | Paused after about 7 days with low activity                                 | Keep-alive job fails | Project paused | App down until it's restored by hand                     | Keep-alive workflow status                       |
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

## Automation (planned)

A scheduled workflow will read usage from the Supabase Management API weekly and open a `cost-flag` issue automatically when a 🟡 threshold is crossed.
