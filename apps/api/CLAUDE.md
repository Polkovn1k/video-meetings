# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands (run from this directory, or via `npm run <script> --workspace=api` from repo root)

```bash
npm run start        # start (no watch)
npm run start:dev    # start in watch mode (dev default, listens on $PORT or 3001)
npm run start:debug  # start with --inspect + watch
npm run start:prod   # run compiled output (node dist/main)
npm run build        # nest build

npm run test         # unit tests (jest, *.spec.ts under src/)
npm run test:watch   # unit tests in watch mode
npm run test:cov     # unit tests with coverage
npm run test:e2e     # e2e tests (jest, config in test/jest-e2e.json)
npm run test:debug   # debug unit tests with --inspect-brk

npm run lint         # eslint --fix over src, apps, libs, test
npm run format       # prettier --write over src/**/*.ts and test/**/*.ts
```

To run a single unit test file: `npx jest <path-to-spec>` (e.g. `npx jest src/app.controller.spec.ts`). To run a single e2e test: `npx jest --config ./test/jest-e2e.json <path>`.

## Architecture

NestJS project, currently a default Nest CLI starter with a single root module — no custom business logic yet.

- `src/main.ts` — bootstraps the app via `NestFactory.create(AppModule)`, listens on `process.env.PORT ?? 3001`
- `src/app.module.ts` — root module, wires `AppController` + `AppService`
- `src/app.controller.ts` / `src/app.service.ts` — default controller/service pair
- `test/` — e2e tests (separate Jest config from unit tests, which run via the `jest` block in `package.json` with `rootDir: src`)

As real modules are added, follow standard Nest structure: one module per feature/domain, each with its own controller/service/module file, registered in `AppModule`'s `imports`.

## Keeping docs in sync

When a change alters this app's architecture (new modules, new external integrations/DB, changed bootstrap/config, changed relationship with `apps/web`), update this file in the same change — not as a follow-up.
