# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands (run from this directory, or via `npm run <script> --workspace=web` from repo root)

```bash
npm run dev     # start Next.js dev server (http://localhost:3000)
npm run build   # production build
npm run start   # run production build
npm run lint    # eslint
```

There is no test setup in this app yet.

## Architecture

Next.js App Router project (`next` 16, React 19), currently a default `create-next-app` scaffold with no custom business logic:

- `src/app/layout.tsx` — root layout
- `src/app/page.tsx` — home page
- `src/app/globals.css`, `src/app/page.module.css` — styling (global CSS + CSS Modules)
- `next.config.ts` — Next.js config (currently empty/default)

Uses TypeScript and ESLint (`eslint-config-next`).

## Keeping docs in sync

When a change alters this app's architecture (new routing structure, new data-fetching layer, new major dependency, changed relationship with `apps/api`), update this file in the same change — not as a follow-up.
