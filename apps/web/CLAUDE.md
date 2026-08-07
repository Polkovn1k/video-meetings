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

Next.js App Router project (`next` 16, React 19), built on the `create-next-app` scaffold:

- `src/app/layout.tsx` — root layout
- `src/app/page.tsx` — home/dashboard page (`"use client"`); guarded route — reads the stored JWT via `useState`/`getStoredAccessToken` (see hydration note below), redirects to `/login` if absent or if `fetchMeetings` returns an `ApiError` (401), shows the current user's email (decoded from the JWT via `getEmailFromAccessToken`) and a "Выйти" button (`clearAccessToken` + redirect to `/login`), and lists the 3 most recent meetings fetched from `GET /meetings?limit=3` (sorting and the limit are applied server-side, not in the browser), with `Skeleton` loading state and an empty state
- `src/app/login/page.tsx` — login page (`"use client"`); HeroUI `Form`/`TextField`/`Card` collecting email + password, submits via `loginUser` in `src/lib/api.ts`, stores the returned JWT (`storeAccessToken`) and redirects to `/` on success; links to `/register`
- `src/app/register/page.tsx` — registration page (`"use client"`); HeroUI `Form`/`TextField`/`Card` collecting email + password + confirm-password, client-side password-match validation, submits via `registerUser` in `src/lib/api.ts`, stores the returned JWT (`storeAccessToken`) and redirects to `/` on success; links to `/login`
- `src/app/meetings/[id]/page.tsx` — meeting details page (`"use client"`); guarded route (same `hydrated`/token pattern as `src/app/page.tsx`, redirects to `/login` if the token is missing or an authenticated request comes back `401`), fetches the meeting via `fetchMeeting` (`GET /meetings/:id`) and its attachments via `fetchMeetingFiles` (`GET /meetings/:id/files`) as two independent requests with their own loading (`Skeleton`)/empty/error state, so a failure on one doesn't block the other; meeting/file state is reset at the start of the fetch effect so a client-side navigation between two meeting IDs (same component instance) can't briefly show the previous meeting's data. Errors render with `role="alert"` for screen readers. Linked from the home page's recent-meetings cards.
  - **Upload**: a hidden native `<input type="file">` triggered by a `Button` ("Загрузить файл"); on change, `uploadMeetingFile` (`POST /meetings/:id/files`, multipart `FormData`) is called immediately (no separate submit step), the button shows `isPending`/`Spinner` while in flight, and a successful upload prepends the returned file to `files` state directly (no refetch). Errors (unsupported format, size limit, etc.) render via `role="alert"` below the button, translated to Russian by `src/lib/api.ts`.
  - **Download**: each file row has a "Скачать" button calling `downloadMeetingFile`, which fetches the file as a `Blob` (with the `Authorization` header — a plain `<a href>` can't attach it) and triggers a save via a transient `<a download>` + `URL.createObjectURL`. Per-file `downloadingFileId` state disables/spinners just that row's button.
  - **Delete**: each file row has a "Удалить" button that opens a shared `AlertDialog` (controlled via `confirmDeleteFileId` state, not an uncontrolled trigger) showing the target file's name; confirming calls `deleteMeetingFile` (`DELETE /meetings/:id/files/:fileId`), removes the file from `files` state on success, and closes the dialog; `deletingFileId` drives the confirm button's `isPending` state and blocks re-entrant deletes.
  - Upload and delete are mutations that resolve after the fact, so both guard against a stale write: `loadedMeetingIdRef` (a ref kept in sync with `loadedMeetingId` via `useEffect`) is checked before applying the result, so a client-side navigation to a different meeting ID (same component instance) while an upload/delete is still in flight can't apply its result to the now-displayed meeting's `files` list. Download has no such guard since it doesn't touch `files` state.
- `src/lib/api.ts` — thin fetch client for `apps/api`: `API_URL` from `NEXT_PUBLIC_API_URL` (default `http://localhost:3001`), `ApiError` for failed requests, translates known API error messages to Russian for display, including two dynamic backend messages matched via regex (unsupported file type, file-too-large with the byte limit interpolated). Exposes `registerUser`/`loginUser`/`fetchMeetings` (authenticated `GET /meetings`, optional `{ limit }` forwarded as a `?limit=` query param), `fetchMeeting` (`GET /meetings/:id`), `fetchMeetingFiles` (`GET /meetings/:id/files`), `uploadMeetingFile` (`POST /meetings/:id/files`, `multipart/form-data`), `deleteMeetingFile` (`DELETE /meetings/:id/files/:fileId`), `downloadMeetingFile` (`GET /meetings/:id/files/:fileId`, returns a `Blob` and drives the browser download — the download endpoint requires the JWT bearer header, so it can't be a plain link), `isAuthError` (checks whether an `ApiError` came from `JwtAuthGuard`, i.e. a missing/invalid token, as opposed to a domain error like "Meeting not found"), plus `localStorage` helpers for the `accessToken` (`getStoredAccessToken`, `storeAccessToken`, `clearAccessToken`) and `getEmailFromAccessToken` (decodes the `email` claim from the JWT payload client-side, no API round-trip)
- `src/lib/format.ts` — shared `dateFormatter` (`Intl.DateTimeFormat('ru-RU', ...)`) used by both `src/app/page.tsx` and `src/app/meetings/[id]/page.tsx`, so meeting/file dates render identically everywhere; also `formatFileSize` (bytes → `"28 Б"`/`"1.4 МБ"`-style string), used by the meeting details page's file list and by `src/lib/api.ts`'s file-too-large error message, so the two don't drift
- `src/app/globals.css` — global styling (Tailwind + HeroUI imports)
- `next.config.ts` — Next.js config (currently empty/default)
- `postcss.config.mjs` — Tailwind CSS v4 PostCSS plugin

Uses TypeScript and ESLint (`eslint-config-next`).

### Auth-guarded pages and hydration

`localStorage` isn't available during SSR, so any page that reads `accessToken` on mount (currently `src/app/page.tsx` and `src/app/meetings/[id]/page.tsx`) must render the same (logged-out) output on the server and on the client's first paint, then re-render once mounted — otherwise Next.js throws a hydration mismatch, or (if the read happens in a `useState` lazy initializer) a `ReferenceError: localStorage is not defined` during SSR. The pattern used: a `hydrated` boolean state flipped to `true` inside a `useEffect` via `queueMicrotask` (calling `setState` synchronously in the effect body trips this repo's `react-hooks/set-state-in-effect` lint rule), and the token/email are only read once `hydrated` is `true`. Follow the same pattern for any new page that needs to branch on `accessToken` during the initial render.

### Environment variables (`apps/web/.env.local`, see root `.env.example`)

- `NEXT_PUBLIC_API_URL` — base URL of `apps/api` (defaults to `http://localhost:3001` in `src/lib/api.ts` if unset)

### UI library

[HeroUI v3](https://heroui.com) (`@heroui/react`) is available for components, built on Tailwind CSS v4 and React Aria. No `<HeroUIProvider>` is needed in v3. Tailwind and HeroUI styles are imported in `src/app/globals.css` (`@import 'tailwindcss'` then `@import '@heroui/styles'`). Components use the compound pattern (e.g. `Card.Header`) and `onPress` instead of `onClick`. Fetch up-to-date docs with the `heroui-react` skill before using a component rather than relying on prior knowledge.

## Test account (for manual/Playwright verification)

A throwaway account exists in the dev DB for verifying auth-guarded pages without re-registering each time: `phase3-test@example.com` / `password123`. Reuse it (login via `/login`) instead of creating a new one, unless it's been deleted from the dev DB.

## Mandatory UI-change verification

For any UI change (new component, layout change, styling change, etc.), the task is only considered done after the change has been:

1. Visually tested in a browser (run and checked on the actual page — e.g. via the `run` skill or Playwright MCP), not just built/type-checked.
2. Reviewed with the `ui-ux-pro-max` skill (consistency with style, colors, typography, UX guidelines, etc.).

Without both steps, the task must not be marked complete.

## Keeping docs in sync

When a change alters this app's architecture (new routing structure, new data-fetching layer, new major dependency, changed relationship with `apps/api`), update this file in the same change — not as a follow-up.
