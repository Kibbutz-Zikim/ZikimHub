# Signing the contributor consent

Everyone who adds code agrees once to the short text in [CLA.md](../../CLA.md), approved 2026-12-24
(ADR 0013). We collect it with [CLA Assistant](https://cla-assistant.io), a free service run by SAP. It
asks each contributor on their first pull request, and shows a check called `license/cla` that turns
green once they agree. It stores GitHub user names and signing dates in Europe.

**Don't merge a participant's pull request before `license/cla` is green.**

**Status 2026-12-24:** signing is on, tested, and required for merging into `main` (steps 1–6). The text
people agree to is in [this public gist](https://gist.github.com/FluffyBunnyO/b9ee1a4b9856252569ac07efa23975a6).
Step 7 is still open for the other admins. The steps stay here in case we need to set it up again.

## Switching it on (an owner of the GitHub organization, about 5 minutes)

1. Open <https://github.com/apps/cla-assistant> → **Install** → `Kibbutz-Zikim` → **Only select
   repositories** → `ZikimHub` → **Install**. It may comment on pull requests and set checks, and for
   people who sign in to it, read their GitHub email address and write gists. It can't change our code.
2. Put the exact text of `CLA.md` in a **public gist** with the same file name, from an owner's GitHub
   account. Keep the gist: deleting it breaks the signing.
3. Sign in at <https://cla-assistant.io> → **Configure CLA** → choose the repository and the gist →
   **Link**. Don't add extra fields: we don't want emails or phones there.
4. Pull requests opened before that don't get the check by themselves. For each one, open
   `https://cla-assistant.io/check/Kibbutz-Zikim/ZikimHub?pullRequest=<number>`.
5. Check that it works: a new participant's pull request shows `license/cla` waiting, and it turns green
   after they agree.
6. Only then make it required: repository Settings → Branches → `main` → required status checks →
   add `license/cla`. Doing this earlier blocks every pull request.
7. Hub admins who push straight to `main` have no pull request to be asked on. They agree at
   `https://cla-assistant.io/Kibbutz-Zikim/ZikimHub`. The text also covers earlier contributions.

## Good to know

- **Someone agreed but the check is still waiting:** their commits probably use an email that isn't
  on their GitHub account. They add it to the account, or fix the email as in the
  [quick start](../quick-start.en.md), and commit again. Then recheck as in step 4.
- **AI tools** listed as co-authors don't need to agree. Only the author of the commit does.
- **Changing the text later** needs a new approval. Then change the gist too, and people are asked again
  on their next pull request.
- **Under 18:** a parent or guardian has to agree as well, and the service can't handle that. Do it on
  paper before merging. The hackathon has no participants under 18.
- **Keep a copy:** export the list of signatures from CLA Assistant after the event, and store it
  privately, not in this repository.
