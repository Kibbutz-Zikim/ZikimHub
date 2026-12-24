# Quick start for hackathon participants

**English** · [עברית](quick-start.he.md)

**Thursday 24 December 19:00 to Friday 25 December 12:00.** You build a small app that opens inside
the community app, "Our Zikim". Sign-in, saving data, four languages and the design are already
there, so you can focus on your idea.

## At home, before the event (about 20 minutes)

1. **Get a GitHub account** at [github.com](https://github.com) and send us your **username**. You'll
   get an invitation by email: accept it.
2. **Hide your email on GitHub.** Our code is public, and so is the email on every change. In
   [Settings → Emails](https://github.com/settings/emails), turn on **Keep my email addresses
   private** and copy the address it shows, ending in `@users.noreply.github.com`.
3. **Install** [Git](https://git-scm.com/downloads) and [Node.js 24](https://nodejs.org/en/download).
4. **Open a terminal** (on Windows: **Git Bash**, which comes with Git) and run:

```
npm install -g pnpm@10
git clone https://github.com/Kibbutz-Zikim/ZikimHub.git
cd ZikimHub
git config user.name "your GitHub username"
git config user.email "the address you copied"
pnpm install
pnpm dev
```

Open <http://localhost:5173>. **If you see a sign-in screen, you're ready.** Press Ctrl+C in the
terminal to stop.

## At the event

**1. Create your app.** Choose a short English name, with dashes instead of spaces:

```
git switch main
git pull
pnpm install
git switch -c my-app
pnpm new-app my-app
pnpm dev
```

**2. Sign in.** Open <http://localhost:5173>. It starts in Hebrew: the button at the top left (הגדרות)
opens the settings, where you can choose English. Then choose **Sign in with a test account**. The email is
`tester1@example.test` (or `tester2`, `tester3`). We'll give you the password in person.

**3. Build.** Your app already works; everything in it is in `apps/my-app/`. Open the `ZikimHub`
folder in your AI tool and describe your idea.

- **Claude Code** finds our guide by itself.
- **Any other tool:** start with "Read `.claude/skills/zikim-app/SKILL.md` and follow it."

**4. Check and send.** Do this every few hours, not only at the end:

```
pnpm run check
git add apps/my-app
git commit -m "What I did"
git push -u origin my-app
```

The first time, GitHub asks you to sign in, then prints a link for opening a **pull request** (a
request to add your app). At the end, you show your app **from your own laptop**. Adding it to the
shared app comes later, after a review. We'll also ask you to agree once to a
[short consent](../CLA.md): you keep ownership of your code, and the
kibbutz may use and change it for any purpose, including commercially.

## Five rules

1. **Change only your own folder,** `apps/my-app/`.
2. **No real people's details:** no names, phones, emails or photos. Everyone at the event sees the
   data you save, and the code is public.
3. **Four languages:** Hebrew, English, Spanish and Portuguese. Your AI tool can write them.
4. **No real money** and no payments.
5. **Never put the test password** in code, in a message or on GitHub.

## When something goes wrong

| What you see                                | What to do                                                                                      |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| "Running scripts is disabled"               | You're in PowerShell. Use **Git Bash** instead.                                                 |
| `pnpm: command not found`                   | Close the terminal, open it again, and repeat `npm install -g pnpm@10`.                         |
| "Found another Vite dev process"            | The hub is already running in another terminal. Close that one first.                           |
| Your app isn't on the home screen           | Stop `pnpm dev` with Ctrl+C and start it again.                                                 |
| `pnpm run check` complains about formatting | Run `npx prettier --write apps/my-app`, then check again.                                       |
| On a Mac, GitHub asks for a password        | Install [GitHub CLI](https://cli.github.com), run `gh auth login`, then push again.             |
| GitHub refuses your push                    | Check that you accepted the invitation, and that you're on your own branch: `git switch my-app` |

Stuck for more than ten minutes? Come and ask us.

**Found a bug in the hub, or have an idea for it?** [Tell us here](https://github.com/Kibbutz-Zikim/ZikimHub/issues/new/choose). The page is public, so
leave out real people's details.
