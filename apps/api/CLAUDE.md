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

NestJS project backed by PostgreSQL via Prisma ORM.

- `src/main.ts` — bootstraps the app via `NestFactory.create(AppModule)`, applies a global `ValidationPipe` (`whitelist: true, transform: true`), enables CORS for `WEB_URL` (via `ConfigService`, so `apps/web` can call the API from the browser), listens on `PORT`.
- `src/config/env.validation.ts` — Joi schema for environment variables (`NODE_ENV`, `PORT`, `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `WEB_URL`); wired into `ConfigModule.forRoot({ isGlobal: true, validationSchema })` in `app.module.ts`, so the process fails fast at startup with a clear error if config is missing or malformed, instead of failing later on first use (e.g. an unset `JWT_SECRET` silently signing tokens with `undefined`). All modules read config via injected `ConfigService`, not `process.env` directly.
- `src/app.module.ts` — root module, wires `ConfigModule`, `PrismaModule`, `AuthModule`, `MeetingsModule`, `AppController` + `AppService`
- `src/prisma/` — `PrismaService` (extends `PrismaClient`, connects via the `@prisma/adapter-pg` driver adapter using `DATABASE_URL` from `ConfigService`) and `PrismaModule` (`@Global`, exports `PrismaService`). `PrismaService` is only ever injected from `infrastructure/` repository implementations — no controller, command/query handler, or application service touches it directly.
- **Layering.** Each feature module (`users`, `meetings`) follows the same shape: `domain/` (entities + repository interfaces + domain errors + domain events, no Prisma/Nest-HTTP imports except `AggregateRoot`/`bcrypt` where noted below), `infrastructure/` (Prisma-backed repository implementations, the only place `PrismaService` and `@prisma/client` types are used), `events/handlers/` (`@nestjs/cqrs` event handlers), and CQRS `commands/`/`queries/` wiring the two together. Command/query handlers depend on repository _interfaces_ (injected via a `Symbol` token), never on `PrismaService`.
- `src/users/` — owns the `User` entity; `AuthModule` depends on it and never touches user persistence directly, since user profile/lookup concerns (and future ones, e.g. email changes or linking meeting participants to accounts) belong to a module of their own, not to authentication.
  - `domain/user.entity.ts` (`User extends AggregateRoot`) — `passwordHash` is a private field, never exposed outside the entity. `User.register(id, email, password)` hashes the password (bcrypt), starts the user off with no `name` (`null`), and applies a `UserRegisteredEvent`; `User.fromPersistence(...)` reconstructs from a DB row; `verifyPassword(password)` delegates the bcrypt comparison so callers never import bcrypt themselves; `toPersistence()` is the one seam that lets the infrastructure layer read the hash to store it. `name` is the entity's one mutable field: exposed read-only via a getter and changed only through `updateName(name)`, which trims the input and rejects a blank name with `InvalidUserNameError` (same "invariant lives in the domain, not only in a DTO validator" rule as `Meeting.schedule`).
  - `domain/invalid-user-name.error.ts` — `InvalidUserNameError`, thrown by `User.updateName` on a blank name.
  - `domain/users.repository.ts` — `UsersRepository` interface (`findByEmail`, `findById`, `create`) + `USERS_REPOSITORY` DI token.
  - `domain/user-already-exists.error.ts` — domain-level error thrown by the repository on a unique-constraint race (see below), independent of any Prisma/HTTP type.
  - `domain/events/user-registered.event.ts` — `UserRegisteredEvent`.
  - `infrastructure/prisma-users.repository.ts` (`PrismaUsersRepository`) — implements `UsersRepository` via `PrismaService`; `create()` catches the Prisma unique-constraint violation (`Prisma.PrismaClientKnownRequestError` code `P2002`) and rethrows it as `UserAlreadyExistsError`, keeping the Prisma error code out of the application layer.
  - `events/handlers/user-registered.handler.ts` — `@EventsHandler(UserRegisteredEvent)`, currently just logs; the seam where welcome-email/onboarding side effects would attach later without touching `UsersService`.
  - `users.service.ts` (`UsersService`) — the narrow interface `UsersModule` exports. `register(email, password)` checks uniqueness (fast path), builds the `User` via `EventPublisher.mergeObjectContext` so the aggregate can publish its event, persists it, and turns both the fast-path check and a `UserAlreadyExistsError` race into the same `ConflictException`. `findByEmail(email)` is the only other exposed method.
  - `users.module.ts` — imports `CqrsModule`, provides `UsersService` + `{ provide: USERS_REPOSITORY, useClass: PrismaUsersRepository }` + the event handler, exports only `UsersService` (not the repository).
- `src/auth/` — authentication only (token issuance/verification); user lookup/creation is delegated to `UsersModule`. Built with `@nestjs/cqrs`.
  - `AuthController` (`POST /auth/register`, `POST /auth/login`) only dispatches to the `CommandBus` — no business logic. Both register and login are commands (login issues a JWT, which is a side effect, so it's not modeled as a query even though it's HTTP `POST` with no persisted state change).
  - `commands/register.command.ts` + `commands/handlers/register.handler.ts` (`RegisterHandler`) — calls `UsersService.register`, then issues the access token.
  - `commands/login.command.ts` + `commands/handlers/login.handler.ts` (`LoginHandler`) — calls `UsersService.findByEmail`, then `user.verifyPassword(password)`; throws 401 if the user doesn't exist or the password is wrong.
  - `access-token.service.ts` (`AccessTokenService`) — shared by both handlers, signs the JWT (`sub` + `email` claims) via `@nestjs/jwt` and returns the raw token `string`; it has no opinion on the HTTP response shape.
  - `authenticated-user.ts` — the `AuthenticatedUser` (`{ id, email }`) type shared by `jwt-auth.guard.ts`, `current-user.decorator.ts`, and `meetings.controller.ts`; declared here (not inside the guard) so consumers depend on a plain shared type instead of a guard's internals.
  - `jwt-auth.guard.ts` (`JwtAuthGuard`) — verifies the `Authorization: Bearer <token>` header via `JwtService` and attaches `request.user = { id, email }`; throws 401 if missing/invalid.
  - `current-user.decorator.ts` (`@CurrentUser()`) — param decorator that reads `request.user` set by `JwtAuthGuard`.
  - `dto/register.dto.ts` + `dto/login.dto.ts` — class-validator (`email` must be a valid email, `password` min length 6).
  - `dto/auth-response.dto.ts` (`AuthResponseDto`) — the `{ accessToken: string }` HTTP response contract; both command handlers wrap `AccessTokenService.issue(...)`'s raw string in this DTO before returning it, so the response shape is owned by the transport layer, not by the JWT-signing service.
  - Both endpoints return `AuthResponseDto` (`{ accessToken: string }`). Register returns 409 if the email is already taken (checked up front, and again as a race-safe fallback if two registrations for the same email land concurrently); login returns 401 for an unknown email or wrong password.
  - `auth.module.ts` imports `CqrsModule`, `UsersModule`, and `JwtModule.registerAsync` (via `ConfigService`, so `JWT_SECRET`/`JWT_EXPIRES_IN` are resolved after config validation, not at module-import time); registers the command handlers as providers alongside `AccessTokenService` and `JwtAuthGuard`; exports `JwtModule` + `JwtAuthGuard` so other modules can guard routes without redeclaring JWT config.
- `src/meetings/` — meetings CRUD (create/list/get), built with `@nestjs/cqrs`, all routes behind `@UseGuards(JwtAuthGuard)`. Write and read paths use separate repository interfaces (CQRS taken to its read/write-model conclusion, without a separate read database):
  - `domain/meeting.entity.ts` (`Meeting extends AggregateRoot`) — `Meeting.schedule(...)` is the only way to construct one; it enforces the domain invariants (date not in the past, at least one participant — deliberately not duplicated as DTO validators, since DTO validation is about request _format_ and this is a business rule) and applies a `MeetingCreatedEvent`. There's no `fromPersistence`: the domain entity is write-only, because reads go through the projection below instead of reconstructing entities.
  - `domain/invalid-meeting.error.ts` — thrown by `Meeting.schedule` on an invariant violation; `CreateMeetingHandler` maps it to a 400.
  - `domain/meetings-write.repository.ts` — `MeetingsWriteRepository` interface (`save(meeting: Meeting)`) + `MEETINGS_WRITE_REPOSITORY` token.
  - `domain/meetings-read.repository.ts` — `MeetingsReadRepository` interface (`findMany(ownerId, limit?)`, `findOne(id, ownerId)`) + `MEETINGS_READ_REPOSITORY` token; returns `read-model/meeting-projection.ts`'s `MeetingProjection` (a flat `{ id, title, date, participants }`), not a `Meeting` entity.
  - `domain/events/meeting-created.event.ts` — `MeetingCreatedEvent`.
  - `infrastructure/prisma-meetings-write.repository.ts` / `infrastructure/prisma-meetings-read.repository.ts` — the only files in this module that import `PrismaService` or `@prisma/client` types.
  - `events/handlers/meeting-created.handler.ts` — `@EventsHandler(MeetingCreatedEvent)`, currently just logs; the seam for future participant-invitation side effects.
  - `MeetingsController` (`POST /meetings`, `GET /meetings`, `GET /meetings/:id`) — reads the caller via `@CurrentUser()`, dispatches to the bus, and does the domain↔transport mapping: parses the DTO's ISO date string into a `Date` before building `CreateMeetingCommand` (so the command's contract is `Date`, not a wire format), and maps whatever the bus returns (`Meeting` entity or `MeetingProjection`) to `MeetingResponse` via `toMeetingResponse`.
  - `commands/create-meeting.command.ts` (`date: Date`) + `commands/handlers/create-meeting.handler.ts` (`CreateMeetingHandler`) — builds the `Meeting` via `Meeting.schedule`, merges it with `EventPublisher` so its event can be published, persists via `MeetingsWriteRepository`, returns the entity.
  - `queries/list-meetings.query.ts` + `queries/handlers/list-meetings.handler.ts` (`ListMeetingsHandler`) — reads via `MeetingsReadRepository.findMany`, ordered by `date` descending; accepts an optional `limit` (from `dto/list-meetings.dto.ts`, `GET /meetings?limit=`, validated 1-100) so "N most recent meetings" is a query concern, not something the frontend sorts/slices client-side.
  - `queries/get-meeting.query.ts` + `queries/handlers/get-meeting.handler.ts` (`GetMeetingHandler`) — reads via `MeetingsReadRepository.findOne`; throws 404 if not found (including when it belongs to another user, to avoid leaking existence).
  - `dto/create-meeting.dto.ts` — class-validator (`title` non-empty string, `date` ISO date string, `participants` array of email strings — an empty array passes DTO validation on purpose; the domain rejects it).
  - `meeting-response.ts` (`toMeetingResponse`) — maps any `{ id, title, date: Date, participants }`-shaped object (entity or projection) to the API response shape (`date` as an ISO string); has no dependency on Prisma or the domain layer, so a Prisma column rename can't silently change the API contract.
  - `meetings.module.ts` imports `CqrsModule`, `AuthModule` (for `JwtAuthGuard`), and `MulterModule.registerAsync` (for the file-upload endpoints below); registers the command/query/event handlers and repository bindings (`useClass` against the `Prisma*Repository` implementations) as providers.
  - `files/` — meeting file attachments (upload, list, download, delete), a submodule inside `MeetingsModule` rather than a separate top-level module, since every operation is gated on meeting ownership and reuses `MeetingsReadRepository`. Follows the same `domain/`/`infrastructure/`/`commands/`/`queries/` layering as the parent module; routes live on `MeetingsController` itself (`POST/GET /meetings/:id/files`, `GET/DELETE /meetings/:id/files/:fileId`), not a separate controller.
    - `domain/meeting-files-write.repository.ts` / `domain/meeting-files-read.repository.ts` — repository interfaces (`save`, `remove` / `findMany`, `findOne`) + DI tokens (`MEETING_FILES_WRITE_REPOSITORY`, `MEETING_FILES_READ_REPOSITORY`); `findOne(meetingId, fileId)` scopes the lookup by both IDs, so a file that exists but belongs to a different meeting can't be addressed by ID alone.
    - `read-model/meeting-file-projection.ts` — flat `{ id, originalName, mimeType, sizeBytes, storagePath, createdAt }` shape returned by both repositories (no separate write-side entity: unlike `Meeting`, a file attachment has no business invariants beyond what `multer` already validates, so a full aggregate would be premature). `storagePath` is only consumed internally (by the download query and delete command below) — `meeting-file-response.ts` never exposes it.
    - `read-model/meeting-file-download.ts` — `MeetingFileDownload` (`{ absolutePath, originalName, mimeType }`), the shape `GetMeetingFileHandler` returns so the controller can stream a response without knowing about `UPLOAD_ROOT` or the projection's relative `storagePath`.
    - `infrastructure/allowed-file-types.ts` — the PRD's format whitelist as an extension → allowed-mimetype(s) map; `isAllowedFile(originalName, mimeType)` requires both the extension and the declared mimetype to match, so a renamed file (e.g. `.exe` renamed to `.mp4`) with a mismatched mimetype is still rejected.
    - `infrastructure/multer-options.factory.ts` (`createMulterOptions`) — builds `multer.diskStorage` options from `ConfigService`: `destination` is always `<UPLOAD_ROOT>/tmp` (created synchronously at factory time), `filename` is `<uuid><ext>` (never the client-supplied name, to rule out path traversal via `originalname`), `limits.fileSize` from `MAX_FILE_SIZE_BYTES`, `fileFilter` rejects via `isAllowedFile`. Wired into `MeetingsModule` via `MulterModule.registerAsync({ inject: [ConfigService], useFactory: createMulterOptions })`, so `FileInterceptor('file')` on the controller picks up these options without redeclaring them per-route.
    - `infrastructure/file-storage.service.ts` (`FileStorageService`) — `moveToMeetingDir(meetingId, fileId, tmpFilePath, originalName)` renames the tmp file into `<UPLOAD_ROOT>/meetings/<meetingId>/<fileId><ext>` (creating the directory first) and returns the path relative to `UPLOAD_ROOT` (so `UPLOAD_ROOT` can move between environments without a data migration); `deleteTmpFile` unlinks a rejected upload's tmp file, swallowing `ENOENT`; `resolveAbsolutePath(storagePath)` joins a stored relative path back onto `UPLOAD_ROOT` (used by download/delete); `deleteFile(storagePath)` unlinks a persisted file, also swallowing `ENOENT` (a DB record whose file is already gone on disk shouldn't block deletion of the record).
    - `domain/meeting-file-not-found.error.ts` (`MeetingFileNotFoundError`) — thrown by `PrismaMeetingFilesWriteRepository.remove` when the Prisma delete hits `P2025` (record already gone), keeping the Prisma error code out of the command handler; `DeleteMeetingFileHandler` catches it and treats the delete as a no-op success, so two concurrent `DELETE`s for the same file both resolve without a 500.
    - `meeting-file-access.service.ts` (`MeetingFileAccessService`) — the ownership-check-then-file-lookup sequence (`MeetingsReadRepository.findOne` → 404 'Meeting not found', then `MeetingFilesReadRepository.findOne` → 404 'File not found') shared by `GetMeetingFileHandler` and `DeleteMeetingFileHandler` via a single `resolveOwnedFile(meetingId, fileId, ownerId)` method, so the access rule can't drift between download and delete.
    - `commands/upload-meeting-file.command.ts` + `commands/handlers/upload-meeting-file.handler.ts` (`UploadMeetingFileHandler`) — this is where meeting ownership is actually checked (via `MeetingsReadRepository.findOne`), deliberately _after_ `multer` has already written the file to the shared `tmp/` directory rather than in `multer`'s `destination` callback: that callback runs synchronously before any Nest guard/handler for this specific meeting ID can execute, so ownership can't be checked there. On a failed ownership check the handler deletes the tmp file and throws 404 (same not-found-not-forbidden shape as `GetMeetingHandler`); on success it generates the file's `id`, moves the tmp file into its final location, and persists metadata.
    - `commands/delete-meeting-file.command.ts` + `commands/handlers/delete-meeting-file.handler.ts` (`DeleteMeetingFileHandler`) — resolves the file via `MeetingFileAccessService`, then removes the DB record via `MeetingFilesWriteRepository.remove` before unlinking the file from disk via `FileStorageService.deleteFile`, so a mid-operation crash leaves at worst an orphaned file on disk rather than a DB record pointing at nothing.
    - `queries/list-meeting-files.query.ts` + `queries/handlers/list-meeting-files.handler.ts` (`ListMeetingFilesHandler`) — same ownership check via `MeetingsReadRepository.findOne` (404 if not found/not owned), then lists via `MeetingFilesReadRepository.findMany`, ordered by `createdAt` descending.
    - `queries/get-meeting-file.query.ts` + `queries/handlers/get-meeting-file.handler.ts` (`GetMeetingFileHandler`) — resolves the file via `MeetingFileAccessService`, then resolves its absolute path via `FileStorageService.resolveAbsolutePath` and returns a `MeetingFileDownload`.
    - `meeting-file-response.ts` (`toMeetingFileResponse`) — maps the projection to the wire shape `{ id, name, mimeType, sizeBytes, uploadedAt }` (ISO string), same "flat mapper independent of Prisma" pattern as `meeting-response.ts`.
    - `MeetingsController`'s `uploadFile` (`POST /meetings/:id/files`, `@UseInterceptors(FileInterceptor('file'))`) throws 400 if the `file` field is missing; `listFiles` (`GET /meetings/:id/files`) has no other special handling — both just dispatch to the bus like the rest of the controller. Multer's own size-limit rejection surfaces as Nest's built-in `PayloadTooLargeException` (413) automatically (see `@nestjs/platform-express`'s `transformException`) — no custom exception filter needed for that path; format rejection happens in `fileFilter` via `isAllowedFile`, which throws a `BadRequestException` (400) directly. `downloadFile` (`GET /meetings/:id/files/:fileId`) is the one handler that takes over the raw response via `@Res()`: it sets `Content-Type`/`Content-Disposition` (built with the `content-disposition` package, for correct filename escaping) and pipes a `createReadStream` of the resolved absolute path — deliberately not `res.download()`, which misbehaves (returns a 404 from the underlying `send` package even though the file exists) when called from inside a Nest request handler in this app's test harness. The stream's `error` event is handled explicitly (logged via the controller's own `Logger`, then a 404 if headers haven't been sent yet or `res.destroy()` otherwise) since `.pipe()` does not forward source errors to the response and an unhandled `error` event on an `EventEmitter` would otherwise crash the whole process. `deleteFile` (`DELETE /meetings/:id/files/:fileId`) returns `204` via `@HttpCode(204)` and otherwise just dispatches to the command bus.
- `prisma/schema.prisma` — Prisma schema: `User` (`id`, `email` unique, `name` nullable — display name, absent for accounts registered before the profile feature and for ones that never set it, `passwordHash`, timestamps, `meetings` relation), `Meeting` (`id`, `title`, `date`, `participants` string array, `ownerId` FK to `User`, timestamps, indexed on `ownerId` since all meeting queries filter by it), and `MeetingFile` (`id`, `meetingId` FK to `Meeting` with `onDelete: Cascade`, `originalName`, `mimeType`, `sizeBytes` as `Int` — matches `MAX_FILE_SIZE_BYTES`'s Postgres `int4` ceiling, so raising the size limit above ~2.1 GB would require widening this to `BigInt` too — `storagePath` relative to `UPLOAD_ROOT`, `createdAt`, indexed on `meetingId`); `prisma/migrations/` holds applied migrations
- `prisma.config.ts` — Prisma CLI config (Prisma 7 no longer reads `datasource.url` from the schema file); loads `DATABASE_URL` from `.env` via `dotenv/config`
- `test/` — e2e tests (separate Jest config from unit tests, which run via the `jest` block in `package.json` with `rootDir: src`). `test/jest-e2e.setup.ts` loads `apps/api/.env` (via `setupFiles` in `jest-e2e.json`) so tests hit the real Postgres DB from `docker-compose.yml` at the repo root; e2e tests avoid needing DB cleanup between runs by generating a unique email per test.

As real modules are added, follow standard Nest structure: one module per feature/domain, each with its own controller/service/module file, registered in `AppModule`'s `imports`.

### Environment variables (`apps/api/.env`, see root `.env.example`)

Validated at startup by `src/config/env.validation.ts` (Joi) — the process exits immediately with a descriptive error if any of these are missing or malformed, rather than failing later on first use.

- `DATABASE_URL` — Postgres connection string (matches `docker-compose.yml` at the repo root); required
- `JWT_SECRET` — HMAC secret for signing access tokens; required
- `JWT_EXPIRES_IN` — access token TTL (`ms`-style string, e.g. `1h`); defaults to `1h`
- `WEB_URL` — origin allowed by CORS; defaults to `http://localhost:3000`
- `PORT` — HTTP port to listen on; defaults to `3001`
- `NODE_ENV` — `development` | `production` | `test`; defaults to `development`
- `MAX_FILE_SIZE_BYTES` — max size (bytes) for a meeting file upload, enforced by `multer`'s `limits.fileSize`; defaults to `1073741824` (1 GB), capped at `2147483647` to stay within the Prisma `sizeBytes` column's `Int` range
- `UPLOAD_ROOT` — filesystem path where meeting file uploads are stored (resolved to an absolute path at startup); defaults to `./uploads`

### Prisma commands (run from `apps/api`)

```bash
npx prisma migrate dev --name <name>   # create + apply a migration (dev DB must be reachable)
npx prisma generate                    # regenerate the Prisma Client (runs automatically after install)
npx prisma studio                      # browse the DB
```

## Keeping docs in sync

When a change alters this app's architecture (new modules, new external integrations/DB, changed bootstrap/config, changed relationship with `apps/web`), update this file in the same change — not as a follow-up.

## File upload

Use this research for it: @docs/research-meeting-file-upload-storage-and-display.md
