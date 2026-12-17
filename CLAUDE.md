# mediateka-api

REST API on Express 5, Prisma 7 (SQLite) and Zod 4. Node 24 runs the TypeScript files directly: there is no build step.

## Docs

- `PRD.md`: read before you change product behavior (media types, statuses, ratings, completion, user isolation, auth) and before you work on anything in its open questions.
- `ROADMAP.md`: read before you choose or start the next task.
- `specs/`: read the feature's spec before you plan, build or review that feature.
- [`docs/openapi.yaml`](docs/openapi.yaml): the API description, served at `/docs`. When an endpoint changes, update its description together with the code.

## Reuse before writing

Each feature lives in `src/<feature>/` as `<feature>.router.ts`, `<feature>.controller.ts`, `<feature>.service.ts` and `<feature>.schema.ts`. Controllers import the service as a namespace (`import * as mediaService`).

Helpers:

- `validate({ body, query, params })` in `src/middleware/validate.ts`: validates every request with Zod. The parsed body replaces `req.body`. The parsed query and params go to `res.locals.query` and `res.locals.params`, because `req.query` is a getter in Express 5. Type them as `Response<unknown, Locals>`, as in `src/media/media.controller.ts`.
- `authenticate` and `getAuthUser(res)` in `src/middleware/authenticate.ts`: protect a route and read the current user.
- `readSessionToken`, `setSessionCookie` and `clearSessionCookie` in the same file: the session cookie.
- `hashToken` in `src/helpers/hash-token.ts`: hash a session token before it reaches the database.
- `applyCompletionRule` in `src/media/completion-rule.ts`: every write of `status` or `rating` goes through it.
- `prisma` from `src/db/prisma.ts`, `env` from `src/config/env.ts`, `logger` from `src/logger.ts`.
- Errors: throw `createError(status, message)` from `http-errors`, or a `ZodError`. `src/middleware/error-handler.ts` turns both into the response.

Schemas (compose new ones from these):

- `src/auth/auth.schema.ts`: `registerSchema`, `loginSchema`.
- `src/media/media.schema.ts`: `mediaTypeSchema`, `mediaStatusSchema`, `ratingSchema`, `createMediaSchema`, `updateMediaSchema`, `listMediaQuerySchema`, `mediaIdParamsSchema`, and the types inferred from them. The enum schemas come from the Prisma enums.

## Checks

Run all three after every change:

- `npm run typecheck`
- `npm run lint`
- `npm run format:check`: covers Markdown too, including this file and `PRD.md`.

## Pitfalls

- Scope every `MediaItem` query by `userId` (`where: { id, userId }`). Another user's item returns 404, the same as a missing one.
- `applyCompletionRule` throws a `ZodError`, so a rule violation returns the validation error shape: 400 with `{ message, errors: { field: [...] } }`.
- The error handler formats every `HttpError` with status 400 as a body error, `{ errors: { body: [message] } }`.
- `mediaRouter.use(authenticate)` runs first: an unknown path under `/media` returns 401 without a session, not 404.
- Imports end in `.ts`. Type-only imports use `import type`. Only erasable TypeScript syntax compiles (`erasableSyntaxOnly`): use union types and `as const` objects in place of `enum`, `namespace` and constructor parameter properties.
- The Prisma client and enums live in `generated/prisma/`, which is gitignored. Import enums from `generated/prisma/enums.ts`.
- `npm run db:reset` deletes all data in `dev.db` without a prompt.
