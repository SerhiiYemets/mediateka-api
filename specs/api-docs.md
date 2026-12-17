# Spec: API documentation

Roadmap task: "API documentation". This spec describes what the feature does, not how to build it.

## Goal

A person who runs the API locally can read a full description of every endpoint and call the API from a browser page. The description is an OpenAPI document in `docs/openapi.yaml`, shown on a Swagger UI page. It describes the API as the code behaves now, and it changes together with the code.

## Behavior

The feature is done when every item below is true.

### Access

1. `GET /docs` and `GET /docs/` return the Swagger UI page.
2. `GET /docs/openapi.yaml` returns the content of `docs/openapi.yaml`.
3. These routes respond without a session and under every `NODE_ENV` value.
4. Paths under `/docs` also serve the local Swagger UI files that the page needs. Any other path under `/docs` returns `404`.
5. The auth rules of the API stay as they are: every route that requires a session today still requires it.
6. After `npm install`, the page works with no internet access: the server itself serves every file of the page, and the page sends no requests to external services.

### Calling the API from the page

7. "Try it out" works for every endpoint.
8. After `POST /auth/login` on the page, the browser stores the `session` cookie and sends it with the next requests from the page.
9. The description marks `GET /auth/me` and every `/media` endpoint as requiring the `session` cookie.
10. The auth mechanism and the cookie settings stay as they are.
11. The example body of `POST /auth/login` holds the demo user's credentials: `{"email":"demo@example.com","password":"password123"}`. A person can press "Try it out" and then "Execute" without typing anything.
12. The example body of `POST /auth/register` uses `new-user@example.com`.
13. The general description of the API says in one line that the demo user exists after `npm run db:reset`.
14. In the local development environment, when the demo user is in the database, a person can log in as the demo user on the page and then get `200` from a protected endpoint, for example `GET /media`.

### Content

15. The description covers exactly the 9 API endpoints: `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `GET /media`, `POST /media`, `GET /media/{id}`, `PATCH /media/{id}`, `DELETE /media/{id}`.
16. `GET /docs`, `GET /docs/` and `GET /docs/openapi.yaml` stay out of the description.
17. For each of the 9 endpoints, the description states its path and query parameters, its request body and its response schemas, wherever the endpoint has them.
18. Every endpoint that returns a response body has an example of a successful response.
19. The description documents the `Set-Cookie` header as the API sends it: `POST /auth/register` and `POST /auth/login` set the `session` cookie, and `POST /auth/logout` removes it.
20. The description states the actual behavior of the code, including the rules that `PRD.md` lists as "not confirmed by the owner".
21. The open questions of `PRD.md` stay out of the description.
22. All text in the description is in English.

### Errors

23. Each endpoint lists every status code it can actually return, with the schema of the response body. Status `500` is the one exception: see item 25. The body parser errors `400`, `413` and `415` are listed for all 9 API endpoints.
24. The two error shapes are each defined once and every endpoint refers to them:
    - validation error, status `400`: `{ message, errors: { field: [...] } }`;
    - other errors (`401`, `404`, `409`, `413`, `415`): `{ message }`.
25. Status `500` is defined once, as a general unexpected server error. Endpoints do not need to list it.
26. Every error example matches an actual API response, for example `"Rating is allowed only for completed items"`, `"At least one field is required"`, `"Unrecognized key"`.
27. Error handling stays as it is.

### Keeping the description current

28. An automated test checks that the 9 API endpoints of the app and the endpoints in the description are the same: it fails when one of them is missing from the description or when the description has an endpoint the app does not have.
29. `README.md` has a section that says where to open the documentation.
30. The Docs section of `CLAUDE.md` links to `docs/openapi.yaml` with the rule: when an endpoint changes, update its description together with the code.
31. The existing tests pass, and `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm test` pass.

## Edge cases

- The demo user is not in the database: login with the example body returns `401` with `"Invalid email or password"`, as the API does today.
- The register example is executed twice: the second call returns `409` with `"Email is already taken"`, as the API does today.
- A protected endpoint is called from the page before login or after `POST /auth/logout`: it returns `401`.
- Routing cases that are not endpoints stay out of the description: `404 "Route not found"` for an unknown path, and `401` for an unknown path under `/media` without a session.
- With `NODE_ENV=production` the documentation is still available. The cookie settings stay as they are, and login from the page is verified only in the local development environment.

## Out of scope

- Generating the description from the Zod schemas. The description is written and updated by hand.
- Tests that check each API response against the schemas in the description.
- API versioning.
- Any change to endpoints, business rules, auth, cookie settings or error handling.

## Open questions

None.
