# Signing the contributor agreement (CLA)

We use [CLA Assistant](https://cla-assistant.io), a free service run by SAP (ADR 0013). It asks each
contributor to sign on their first pull request, and shows a check called `license/cla` that turns
green once they have. It stores GitHub user names and signing dates in Europe.

**Until the agreement is approved:** participants open pull requests as usual, and we don't merge
any of them. Nobody signs the draft, because a signature belongs to the exact text that was signed.

## Now, before approval (an owner of the GitHub organization, 2 minutes)

1. Open <https://github.com/apps/cla-assistant> → **Install** → `Kibbutz-Zikim`.
2. Choose **Only select repositories** → `ZikimHub` → **Install**.

Nothing changes for participants: it ignores a repository until an agreement is linked to it.

It may comment on pull requests and set checks, and for people who sign in to it, read their GitHub
email address and write gists. It can't change our code.

## When the agreement is approved

1. Put the approved text in `CLA.md`, remove the "DRAFT" note, and merge that. Do the same for
   anything the review changed in `LICENSE.md`, and mark ADR 0013 as accepted.
2. Copy the same text into a **public gist** named `CLA.md`, from an owner's GitHub account. Keep the
   gist: deleting it breaks the signing.
3. Sign in at <https://cla-assistant.io> → **Configure CLA** → choose the repository and the gist →
   **Link**. Don't add extra fields: we don't want emails or phones there.
4. Open pull requests don't get the check by themselves. For each one, open
   `https://cla-assistant.io/check/Kibbutz-Zikim/ZikimHub?pullRequest=<number>`.
5. Check that it works: an unsigned pull request shows `license/cla` waiting, and it turns green after
   signing.
6. Only then make it required: repository Settings → Branches → `main` → required status checks →
   add `license/cla`. Doing this earlier blocks every pull request.
7. Hub admins who wrote code sign too. Work they pushed straight to `main` has no pull request, so
   agree with the kibbutz on how that part is covered.

## Good to know

- **Someone signed but the check is still waiting:** their commits probably use an email that isn't
  on their GitHub account. They add it to the account, or fix the email as in the
  [quick start](../quick-start.en.md), and commit again. Then recheck as in step 4.
- **AI tools** listed as co-authors don't need to sign. Only the author of the commit does.
- **The text changed later:** edit the gist too. People are asked to sign again on their next pull
  request.
- **Under 18:** a parent or guardian has to agree as well, and the service can't handle that. Do it on
  paper before merging. The hackathon has no participants under 18.
- **Keep a copy:** export the list of signatures from CLA Assistant after the event, and store it
  privately, not in this repository.
