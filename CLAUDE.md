# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository structure

This is an npm workspaces monorepo with two apps:

- `apps/web` — Next.js frontend (see `apps/web/CLAUDE.md`)
- `apps/api` — NestJS backend (see `apps/api/CLAUDE.md`)

Both apps are currently near-default scaffolds (create-next-app / Nest CLI starter) with no custom business logic yet.

## Common commands (run from repo root)

```bash
npm run dev:web      # start Next.js dev server (apps/web)
npm run dev:api      # start NestJS in watch mode (apps/api)
npm run build        # build all workspaces
npm run build:web    # build apps/web only
npm run build:api    # build apps/api only
npm run lint         # lint all workspaces
npm run lint:web     # lint apps/web only
npm run lint:api     # lint apps/api only
npm run format       # prettier --write .
npm run format:check # prettier --check .
```

Per-app commands (tests, single-test runs, etc.) are documented in each app's own `CLAUDE.md`.

## Notes

- Workspaces are defined via the root `package.json` (`workspaces: ["apps/*"]`); install dependencies from the repo root with `npm install`, not inside individual `apps/*` directories.
- Prettier is configured at the root and applies across both workspaces.

## Keeping docs in sync

When a change alters the architecture described here (new app/workspace, new top-level scripts, changes to how the apps relate to each other), update this `CLAUDE.md` — and the affected `apps/*/CLAUDE.md` — in the same change, not as a follow-up.

## Git commits

Always use the `git-commit` skill when creating a commit. Do not include `Co-Authored-By` or `Claude-Session` trailers in commit messages.
