# Product requirements: mediateka-api

## Product

A REST API for personal use. One user is one person who keeps their own list of books, movies, series and games. There is no frontend. The project runs only locally.

## Features

- Accounts: register, log in, log out, get the current user. Auth uses a session cookie.
- Media items: create, read, partially update, delete.
- Item list: filter by status and type, sort by rating, pagination.

## Business rules

### Confirmed by the owner

- Users never see other users' items.
- A rating is an integer from 1 to 5.
- Only a completed item can have a rating.
- A client can sort the list by rating, highest or lowest first. Items without a rating come last. Without this sort, the list keeps its default order. Details: `specs/sort-by-rating.md`.
- A client can filter the list by one media type. The filter works together with the status filter, the rating sort and pagination. Details: `specs/filter-by-type.md`.

### Current behavior in code, not confirmed by the owner

- Media types: `book`, `movie`, `series`, `game` (`prisma/schema.prisma:11-16`).
- Statuses: `planned`, `in_progress`, `completed` (`prisma/schema.prisma:18-22`). The default is `planned` (`src/media/media.schema.ts:14`).
- A title is trimmed and has 1 to 100 characters (`src/media/media.schema.ts:7`).
- A request with a rating for an item that is not completed returns 400 (`src/media/completion-rule.ts:22-31`).
- When an item becomes completed, `completedAt` is set to the current time (`src/media/completion-rule.ts:43`).
- While an item stays completed, it keeps `completedAt` and keeps its rating unless a new rating is sent (`src/media/completion-rule.ts:35-41`).
- When an item leaves `completed`, its rating and `completedAt` are erased (`src/media/completion-rule.ts:32`).
- Another user's item returns 404, the same as a missing item (`src/media/media.service.ts:78-87`, `:116`, `:131-138`).
- By default, the list is sorted newest first (`src/media/media.service.ts:51-54`). The default page size is 20, the maximum is 100 (`src/media/media.schema.ts:35-36`).
- An email is unique (`prisma/schema.prisma:26`) and is stored in lowercase (`src/auth/auth.schema.ts:3`). A taken email returns 409 (`src/auth/auth.service.ts:47-54`).
- A password at registration has at least 8 characters (`src/auth/auth.schema.ts:7`).
- A session lasts 7 days (`src/auth/auth.service.ts:9`). Each login creates a new session (`src/auth/auth.service.ts:69`). Logout ends only the current session (`src/auth/auth.service.ts:73-75`).

## Open questions

The owner has not decided these. The current code behavior is given for each.

1. A rating sent for an item that is not completed: reject it or ignore it? Now: 400.
2. Can the user remove the rating of a completed item? Now: no.
3. When an item leaves `completed`, must its rating and `completedAt` be erased? Now: yes.
4. Can the user set `completedAt`? Now: no, it is the time of completion.
5. Can one user have two items with the same title and type? Now: yes.
6. Are other media types or statuses needed, for example `dropped`? Now: four types, three statuses.
7. Does the list need search or sorting by fields other than rating? Are the page size limits requirements? Now: status and type filters only, newest first by default or by rating on request, 20 by default, 100 at most.
8. Is the 7-day session lifetime a requirement? Is "log out everywhere" needed? Now: 7 days, no.
9. Is account management needed: change email or password, reset the password, delete the account? Now: none.
10. Security: is a limit on login attempts needed? Is a maximum password length needed? Now: neither exists.
