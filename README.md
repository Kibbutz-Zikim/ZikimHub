# ZikimHub

The community hub for Kibbutz Zikim: one installable app (Android, iOS, PC) that hosts community sub-apps such as the library, community board, facility booking and more. Available in Hebrew, English, Spanish and Portuguese, and designed for every age.

> **Status:** pre-alpha. The foundations are being built ahead of the hackathon on 2026-12-24.

## Building a sub-app (hackathon participants)

**Start here:** [מדריך מהיר בעברית](docs/quick-start.he.md) · [Quick start in English](docs/quick-start.en.md)

Each project is a folder under `apps/<slug>/` that plugs into the hub. With Claude Code, the
`zikim-app` skill in `.claude/skills/` guides your agent; it triggers on its own when you work on an
app. With another tool, point it at [.claude/skills/zikim-app/SKILL.md](.claude/skills/zikim-app/SKILL.md)
and its `references/` folder: they are plain Markdown.

```
pnpm install             # once (needs Node 24 and pnpm 10)
pnpm new-app my-app      # creates a working app in apps/my-app/
pnpm dev                 # the hub at http://localhost:5173
pnpm run check           # everything CI checks on your pull request
```

What the SDK and UI kit offer: [packages/sdk/CATALOG.md](packages/sdk/CATALOG.md). What changed:
[packages/sdk/CHANGELOG.md](packages/sdk/CHANGELOG.md).

## Docs

- [Architecture decisions (ADRs)](docs/adr/README.md)
- [Project board](https://github.com/orgs/Kibbutz-Zikim/projects/1/views/2): bugs, ideas and open work ([report something](https://github.com/Kibbutz-Zikim/ZikimHub/issues/new/choose))
- [Roadmap](docs/roadmap.md)
- [Open topics](docs/open-topics.md)
- [Cost watch ($0 budget)](docs/cost-watch.md)
- [Disaster-recovery runbook](docs/runbooks/disaster-recovery.md)

## License

[PolyForm Noncommercial 1.0.0](LICENSE.md): free to use, change and share for non-commercial purposes. Commercial use needs permission from the owner, Zikim Residents - Community Settlement Cooperative Society Ltd. (מתיישבי זיקים - אגודה להתיישבות קהילתית אגודה שיתופית בע"מ). Contributors sign the [Contributor License Agreement](CLA.md) (draft, pending legal review). See [ADR 0013](docs/adr/0013-licensing.md).
