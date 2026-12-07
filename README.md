# Request Workflow

A small full-stack app for managing requests through controlled status transitions with backend-enforced roles.

Built with Next.js (App Router), TypeScript, API route handlers and Zod. Storage is in memory, so it runs locally with no extra infrastructure.

**Workflow:** `Draft -> Submitted -> Approved | Rejected`, and `Draft | Submitted -> Cancelled`.

## Setup

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests (node:test via tsx)
npm run typecheck
npm run build && npm start
```

Requires Node 18.18+ (tested on Node 22).

## Roles and permissions

| Action | Who | Allowed from | Result |
| --- | --- | --- | --- |
| create | Creator | n/a | Draft |
| submit | Creator (owner) | Draft | Submitted |
| approve | Reviewer | Submitted | Approved |
| reject | Reviewer | Submitted | Rejected |
| cancel | Creator (owner) | Draft, Submitted | Cancelled |

Approved, Rejected and Cancelled are terminal.

## Demo users and "auth"

There is no real login. Three seeded users exist (`GET /api/users`):
`u-creator-1`, `u-creator-2`, `u-reviewer-1`. Every request to `/api/requests*` must send the acting user's id in an `x-user-id` header. The UI has an "Acting as" switcher that sets it. The role is always looked up on the server from that id, never taken from the client.

## API

All responses are `{ "data": ... }` on success or `{ "error": { "code", "message", "details?" } }` on failure.

| Method | Path | Body | Notes |
| --- | --- | --- | --- |
| GET | `/api/users` | | Demo users |
| GET | `/api/requests` | | Creators see their own, Reviewers see all |
| POST | `/api/requests` | `{ title, description }` | Creator only. Returns 201, status Draft |
| GET | `/api/requests/:id` | | |
| POST | `/api/requests/:id/transition` | `{ action: "submit" \| "approve" \| "reject" \| "cancel" }` | Validates role, ownership and state |

Status codes: `200`/`201` success, `400` malformed JSON, `401` missing/unknown user, `403` wrong role or not the owner, `404` not found (also used when a Creator asks for someone else's request), `409` invalid transition (for example approving a Draft, cancelling an Approved request), `422` Zod validation failure.

Example:

```bash
curl -X POST localhost:3000/api/requests -H 'content-type: application/json' -H 'x-user-id: u-creator-1' \
  -d '{"title":"New laptop","description":"For dev work"}'
curl -X POST localhost:3000/api/requests/<id>/transition -H 'content-type: application/json' -H 'x-user-id: u-creator-1' -d '{"action":"submit"}'
curl -X POST localhost:3000/api/requests/<id>/transition -H 'content-type: application/json' -H 'x-user-id: u-reviewer-1' -d '{"action":"approve"}'
```

## Design decisions

- **One transition function.** `src/lib/transitions.ts` holds a rule table (role, allowed source states, target state, owner-only) and `validateTransition()`. It checks role first, then ownership, then state. Nothing else decides whether a transition is legal. The UI uses the same function only to decide which buttons to show; the server still re-checks every call.
- **Layering.** Route handlers (`src/app/api`) only parse HTTP, call the service and format the response. Business rules live in `src/lib/service.ts`, which has no HTTP code. `src/lib/store.ts` is the only module that knows storage is in memory, so a database can replace it without touching the rest.
- **Validation.** Zod schemas (`src/lib/schemas.ts`) validate every payload. Schemas are strict, so unknown fields are rejected. Failures return field-level errors.
- **Structured errors.** A small `AppError` class maps error codes to HTTP statuses in one place.
- **Action endpoint.** Transitions are `POST /requests/:id/transition` with an action name, not a free-form status write. Clients cannot ask for an arbitrary target status.

## Assumptions

- Cancel is allowed from Draft and Submitted, since the brief says "before approval". Rejected and Cancelled requests cannot be cancelled again.
- Only the Creator who owns a request can submit or cancel it.
- Reviewers can read all requests (including Drafts) but can only act on Submitted ones; trying anything else gives a clear 403 or 409.
- A Creator asking for another Creator's request gets 404, so request ids do not leak.
- In-memory data resets on restart. On serverless hosts such as Vercel each instance has its own memory, so data can reset or differ between instances. That is fine for this demo; use a database for real use.

## Project layout

```
src/app/page.tsx                       UI
src/app/api/...                        route handlers
src/lib/transitions.ts                 centralized transition rules
src/lib/service.ts                     business logic
src/lib/store.ts                       in-memory storage and seed users
src/lib/schemas.ts                     Zod schemas
src/lib/errors.ts, http.ts             error type and HTTP helpers
tests/workflow.test.ts                 unit tests
```
