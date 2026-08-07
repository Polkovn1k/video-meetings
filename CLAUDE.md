# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository structure

This is an npm workspaces monorepo with two apps:

- `apps/web` — Next.js frontend (see `apps/web/CLAUDE.md`)
- `apps/api` — NestJS backend (see `apps/api/CLAUDE.md`)

`apps/web` is a Next.js/HeroUI frontend with auth pages (`/login`, `/register`), a home dashboard listing recent meetings, and a meeting details page (`/meetings/:id`) with attachment upload/download/delete. `apps/api` has a Postgres/Prisma-backed auth module (registration + login), CORS enabled for `apps/web` (`WEB_URL`, defaults to `http://localhost:3000`), and a JWT-guarded meetings module (create/list/get) with a file-attachments submodule (upload/list/download/delete, backed by disk storage under `UPLOAD_ROOT`); see `apps/api/CLAUDE.md` and `apps/web/CLAUDE.md` for details.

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

## Screenshots

Screenshots taken while testing (e.g. via Playwright) must be saved to `screenshots/` at the repo root, not the root directory itself. This folder is gitignored.

## Keeping docs in sync

When a change alters the architecture described here (new app/workspace, new top-level scripts, changes to how the apps relate to each other), update this `CLAUDE.md` — and the affected `apps/*/CLAUDE.md` — in the same change, not as a follow-up.

## Git commits

Always use the `git-commit` skill when creating a commit. Do not include `Co-Authored-By` or `Claude-Session` trailers in commit messages.
