# Polls & Votes: Youssefff25

CS425 Service-Oriented Computing · ServiceHub team project
Member: **Youssefff25** · Services: **polls** (port 3019) and **votes** (port 3020) · Real-time feature: **Server-Sent Events (live poll results)** · Frontend area: `/polls`

---

## 1. Overview

Team members use polls to make quick decisions together ("Which day should we hold the demo?"). I split the feature into two microservices, and each one has its own MongoDB database:

| Service | Purpose |
|---|---|
| **polls** | Owns the polls: a question, 2–6 options (each with a short id `o1`, `o2`, …), an optional project id and an `open` / `closed` status. When the creator closes a poll, it asks **votes** for the final tally, picks the winner and notifies the creator through the teammate **Notifications Service**. |
| **votes** | Owns the ballots: one per user per poll, enforced by a unique index. Before saving a ballot it checks with **polls** that the poll is open and the option exists. It counts the results and **streams them live with SSE** to every browser watching the poll. |

Every request from the browser passes through the shared API Gateway (`/api/polls/...`, `/api/votes/...`). The two services also call each other directly (votes → polls to validate a vote, polls → votes for the final results).

---

## 2. Architecture

```mermaid
flowchart LR
    B[Browser<br/>Next.js pages /polls] -->|HTTP + SSE<br/>/api/polls, /api/votes| G[API Gateway :3000]
    W[Next.js server :3004<br/>SSG / SSR / ISR] -->|serverFetch| G
    G -->|/polls/...| P[polls service :3019]
    G -->|/votes/... incl. SSE stream| V[votes service :3020]
    P --- PDB[(MongoDB<br/>database: polls<br/>collection: polls)]
    V --- VDB[(MongoDB<br/>database: votes<br/>collection: ballots)]
    V -->|GET /polls/:id<br/>validate poll + option| P
    P -->|GET /votes/results/:id<br/>final tally on close| V
    P -->|POST /notifications<br/>poll closed + winner| N[Notifications Service :3003<br/>owner: MinaAtef13]
    G -->|/auth/verify| A[Auth Service :3001]
```

- The gateway checks the token with the Auth Service; each of my services checks it **again** with its own JWT guard.
- Service-to-service calls go directly (not through the gateway). They forward the user's `Authorization` header, send `X-Caller-Service`, and use a 3 s timeout.

---

## 3. API endpoints

All examples are real responses from my local run (through `http://localhost:3000/api`). Protected routes need `Authorization: Bearer <token>` (from `POST /api/auth/login`).

### 3.1 polls service (prefix `/polls`)

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/polls/public/health` | open | Health check |
| GET | `/polls/public/stats` | open | Open / closed counts (ISR page) |
| GET | `/polls/public/open` | open | Open polls, question + options only (SSG page) |
| GET | `/polls` | token | List polls. Query: `status=open\|closed`, `mine=true`, `projectId` |
| GET | `/polls/:id` | token | One poll. **Called by votes to validate a ballot** |
| POST | `/polls` | token | Create `{ question, options: string[] (2–6), projectId? }` |
| PATCH | `/polls/:id/close` | token (creator only) | Close, fetch final results from votes, notify the creator |

**GET /polls/public/health**
```json
{ "status": "ok", "service": "polls" }
```

**GET /polls/public/stats**
```json
{ "total": 1, "open": 1, "closed": 0, "generatedAt": "2026-12-20T16:19:33.286Z" }
```

**GET /polls/public/open**
```json
[
  { "_id": "6b28009b317fba1763608b7b", "question": "Which day for the demo?",
    "options": [ { "id": "o1", "text": "Monday" }, { "id": "o2", "text": "Tuesday" } ],
    "createdAt": "2026-12-20T16:21:47.339Z" }
]
```

**GET /polls?mine=true**: an array of full poll documents (same shape as the POST response below).

**GET /polls/:id**: one poll (same shape as below).
Errors: `400 {"message":"\"abc\" is not a valid poll id"}` (custom pipe), `404 {"message":"Poll … not found"}`.

**POST /polls**
Request (extra spaces are cleaned by the custom `NormalizePollPipe`):
```json
{ "question": "  Which   day for the demo? ", "options": ["  Monday ", "Tuesday"] }
```
Response `201`:
```json
{
  "_id": "6b28009b317fba1763608b7b",
  "question": "Which day for the demo?",
  "options": [ { "id": "o1", "text": "Monday" }, { "id": "o2", "text": "Tuesday" } ],
  "createdBy": "alice@test.dev",
  "projectId": null,
  "status": "open",
  "closedAt": null,
  "createdAt": "2026-12-20T16:21:47.339Z",
  "updatedAt": "2026-12-20T16:21:47.339Z"
}
```
Errors: `400 ["options must contain at least 2 elements"]` (DTO), `400 duplicate option "mon"` (custom pipe), `401 Bearer token required`.

**PATCH /polls/:id/close** (no body)
Response `200`:
```json
{
  "poll": { "_id": "6b28017645484fefa2f15ba6", "question": "SSE test: tabs or spaces?", "status": "closed",
            "closedAt": "2026-12-20T16:27:16.822Z", "createdBy": "carol@test.dev", "...": "..." },
  "results": { "pollId": "6b28017645484fefa2f15ba6", "totals": { "o1": 1, "o2": 1 }, "totalVotes": 2 },
  "winner": { "optionIds": ["o1", "o2"], "text": "Tabs / Spaces (tie)", "votes": 1 },
  "notified": true
}
```
Errors: `403 Only the creator of the poll can close it`, `409 Poll is already closed`, `404`.

### 3.2 votes service (prefix `/votes`)

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/votes/public/health` | open | Health check |
| GET | `/votes/public/stats` | open | Total ballots (ISR page) |
| POST | `/votes` | token | Cast `{ pollId, optionId }` |
| GET | `/votes/results/:pollId` | token | Current tally (also used by polls when closing) |
| GET | `/votes/mine` | token | The current user's ballots (SSR board) |
| GET (SSE) | `/votes/stream/:pollId` | token (`?access_token=`) | **Live results stream** |

**GET /votes/public/health**
```json
{ "status": "ok", "service": "votes" }
```

**GET /votes/public/stats**
```json
{ "totalBallots": 2, "pollsWithVotes": 1, "distinctVoters": 2, "generatedAt": "2026-12-20T16:24:01.234Z" }
```

**POST /votes**
Request:
```json
{ "pollId": "6b28009b317fba1763608b7b", "optionId": "o1" }
```
Response `201`:
```json
{
  "ballot": { "_id": "6b28011d12b2650e9c90bdf1", "pollId": "6b28009b317fba1763608b7b", "optionId": "o1",
              "voterId": "alice@test.dev", "createdAt": "2026-12-20T16:23:57.854Z" },
  "results": { "pollId": "6b28009b317fba1763608b7b", "totals": { "o1": 1 }, "totalVotes": 1 }
}
```
Errors (all real):
| Case | Status | Body message |
|---|---|---|
| Same user votes twice | 409 | `You already voted in this poll` |
| Option not in the poll | 400 | `Option o9 is not part of this poll` |
| Poll is closed | 400 | `This poll is closed` |
| Poll does not exist | 404 | `Poll 6b28009b317fba1763608b70 not found` |
| polls service down | 503 | `Polls service is unavailable, the vote could not be checked…` |

**GET /votes/results/:pollId**
```json
{ "pollId": "6b28009b317fba1763608b7b", "totals": { "o1": 1, "o2": 1 }, "totalVotes": 2 }
```

**GET /votes/mine**
```json
[ { "_id": "6b28011f12b2650e9c90bdf6", "pollId": "6b28009b317fba1763608b7b", "optionId": "o2",
    "voterId": "bob@test.dev", "createdAt": "2026-12-20T16:23:59.512Z" } ]
```

**GET /votes/stream/:pollId** (`Content-Type: text/event-stream`), see section 5:
```
event: results
id: 1
data: {"pollId":"6b28017645484fefa2f15ba6","totals":{},"totalVotes":0}

event: results
id: 2
data: {"pollId":"6b28017645484fefa2f15ba6","totals":{"o2":1},"totalVotes":1}

event: ping
id: 4
data: {"now":"2026-12-20T16:25:41.594Z"}
```

---

## 4. Database schemas

**Database `polls`, collection `polls`** (`apps/polls/src/poll.schema.ts`)

| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | |
| `question` | string | required, trimmed, max 200 |
| `options` | `[{ id: string, text: string }]` | 2–6 items, ids `o1`…`o6`, text max 100 |
| `createdBy` | string | creator's email (JWT `email`), indexed |
| `projectId` | string \| null | optional link to a project |
| `status` | `'open' \| 'closed'` | default `open`, indexed |
| `closedAt` | Date \| null | set when closed |
| `createdAt`, `updatedAt` | Date | timestamps |

**Database `votes`, collection `ballots`** (`apps/votes/src/ballot.schema.ts`)

| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | |
| `pollId` | string | indexed |
| `optionId` | string | e.g. `o2` |
| `voterId` | string | voter's email (JWT `email`) |
| `createdAt` | Date | timestamp |
| index | `{ pollId: 1, voterId: 1 }` **unique** | one vote per person per poll; a race between two requests still ends in a 409 |

---

## 5. Real-time feature: Server-Sent Events (live poll results)

**Why SSE:** results only travel **from the server to the browser**, and they change every time someone votes. SSE fits that exactly: it is plain HTTP (it works through the gateway's streaming proxy and on Vercel), the browser's `EventSource` **reconnects automatically**, and there is no extra library. WebSockets would add a two-way channel I don't need, and polling would waste requests and lag behind. (houssenii also uses SSE, but for a different feature: a comment stream.)

**How it works** (`apps/votes/src/results-stream.ts`, `votes.controller.ts`, `votes.service.ts`):
1. `GET /votes/stream/:pollId` is a NestJS `@Sse()` route that returns an RxJS `Observable<MessageEvent>`.
2. On connect it sends the current tally once (event `results`).
3. After `POST /votes` saves a ballot, the service recomputes the tally and pushes it into an RxJS `Subject`; each stream filters it by `pollId` and sends it immediately.
4. **Serverless safety:** every 3 s each stream re-reads the tally from MongoDB and sends it only if the totals changed, so a vote saved by *another copy* of the service (Vercel runs several) still reaches everybody.
5. A `ping` heartbeat every 15 s keeps proxies from closing an idle connection.
6. The browser (`apps/web/app/polls/live/page.tsx`) opens `new EventSource(sseUrl('/votes/stream/' + pollId))`. The token goes in `?access_token=` because EventSource cannot set headers. The gateway and my guard both accept it. Each `results` event redraws the bars (plain `div` widths).

```mermaid
sequenceDiagram
    participant A as Browser A (alice)
    participant B as Browser B (bob)
    participant G as API Gateway
    participant V as votes service
    participant P as polls service
    participant DB as MongoDB votes

    A->>G: GET /api/votes/stream/:id?access_token=…
    G->>V: proxy (streaming)
    V-->>A: event: results {totals:{}, totalVotes:0}
    B->>G: GET /api/votes/stream/:id?access_token=…
    V-->>B: event: results {totals:{}, totalVotes:0}
    B->>G: POST /api/votes {pollId, optionId:"o2"}
    G->>V: POST /votes
    V->>P: GET /polls/:id (X-Caller-Service: votes)
    P-->>V: poll is open, option o2 exists
    V->>DB: insert ballot (unique pollId+voterId)
    V->>V: tally() → Subject.next(results)
    V-->>A: event: results {o2:1, totalVotes:1}
    V-->>B: event: results {o2:1, totalVotes:1}
    Note over V,DB: every 3 s: re-read tally, emit only if changed
    Note over V,A: every 15 s: event: ping
```

**How to test:** log in as two different users (normal window + private window, or two browser profiles), open `/polls/live` on the same poll in both, and vote in one: the bars move in both windows right away. From the command line: `curl -N "http://localhost:3000/api/votes/stream/<pollId>?access_token=<token>"`.

| Window 1 (alice) | Window 2 (bob) |
|---|---|
| ![SSE window 1](screenshots/Youssefff25/sse-window-1-alice.png) | ![SSE window 2](screenshots/Youssefff25/sse-window-2-bob.png) |

In both windows the stream is `live` and the bars show the same 3 votes: bob voted, alice voted, and a third user voted through the API. All three updates arrived over SSE without a reload.

---

## 6. Next.js pages (`apps/web/app/polls/`)

| Route | File | Method | Why this method |
|---|---|---|---|
| `/polls` | `page.tsx` | **SSG** (`dynamic = 'force-static'`) | Describes the area and lists the open polls fetched once at build time from `/polls/public/open`. The text only changes when the site is redeployed, so a pre-built static page is the fastest option. Falls back to a message if polls is down at build time. |
| `/polls/live` | `live/page.tsx` | **CSR** (`'use client'`) | Needs the user's token (localStorage) and a live `EventSource` connection, which only exist in the browser. Create a poll, vote, live SSE bars, close the poll. Shows "Log in first" without a token. |
| `/polls/board` | `board/page.tsx` | **SSR** (`dynamic = 'force-dynamic'`) | Personal data (polls I created, polls I voted in) that must be current on every request. Uses `serverFetch(…, { auth: true, cache: 'no-store' })` with the token cookie. |
| `/polls/stats` | `stats/page.tsx` | **ISR** (`revalidate = 60`) | Totals from both `/public/stats` endpoints. They don't need to be live to the second, so the page is cached and regenerated in the background at most every 60 s. |

Shared helpers in my folder: `types.ts` (response types) and `ResultBars.tsx` (the bar chart, plain divs). Every `serverFetch` result is checked for `null`, so the site builds even when my services are not deployed. The production build confirms the methods: `/polls` ○ static, `/polls/board` ƒ dynamic, `/polls/stats` revalidate 1m.

| SSG `/polls` | CSR `/polls/live` |
|---|---|
| ![SSG](screenshots/Youssefff25/page-overview-ssg.png) | ![CSR](screenshots/Youssefff25/page-live-csr.png) |
| **SSR `/polls/board`** | **ISR `/polls/stats`** |
| ![SSR](screenshots/Youssefff25/page-board-ssr.png) | ![ISR](screenshots/Youssefff25/page-stats-isr.png) |

Logged-out CSR page: ![logged out](screenshots/Youssefff25/page-live-logged-out.png)

---

## 7. Where each NestJS building block is used

| Block | polls (`apps/polls/src/`) | votes (`apps/votes/src/`) |
|---|---|---|
| **Module** | `app.module.ts`: Mongoose connection (`POLLS_DATABASE_URL`), `Poll` model, controller, service, `VotesClient`, `NotificationsClient` | `app.module.ts`: Mongoose connection (`VOTES_DATABASE_URL`), `Ballot` model, controller, service, `PollsClient` |
| **Controller** | `polls.controller.ts` | `votes.controller.ts` (including the `@Sse()` route) |
| **Service** | `polls.service.ts`: create/list/get/close, winner, stats | `votes.service.ts`: cast, tally, RxJS `Subject` for live results, stats |
| **DTO** (class-validator) | `dto.ts`: `CreatePollDto` (`@MaxLength(200)`, `@ArrayMinSize(2)`, `@ArrayMaxSize(6)`, each option a non-empty string ≤ 100), `ListPollsQuery` (`@IsIn`) | `dto.ts`: `CastVoteDto` (`@IsMongoId` pollId, `@Matches(/^o\d+$/)` optionId) |
| **Global pipe** | `main.ts`: `ValidationPipe({ whitelist: true, transform: true })` | `main.ts`: same |
| **Custom pipes** | `parse-object-id.pipe.ts` (`:id` must be a 24-hex ObjectId → 400 instead of 500); `normalize-poll.pipe.ts` (trims question/options, collapses spaces, rejects blank and duplicate options) | `parse-object-id.pipe.ts` on `results/:pollId` and `stream/:pollId` |
| **Custom interceptor** | `response-time.interceptor.ts`: adds `X-Response-Time`, logs `METHOD path from <X-Caller-Service> -> status in Nms` | `caller-timing.interceptor.ts`: same for normal requests; for SSE it logs when a stream opens and how long it stayed open |
| **Guard** | `jwt-auth.guard.ts`: verifies the bearer JWT with `JWT_SECRET`, sets `request.user = { id, email, role }` | `jwt-auth.guard.ts`: same, and also accepts `?access_token=` for EventSource |
| **Decorator** | `public.decorator.ts`: `@Public()` for `/public/*` routes | `public.decorator.ts` |

Example interceptor log lines:
```
[Polls] POST /polls from client -> 201 in 194ms
[Votes] SSE open /votes/stream/6b28…?access_token=*** by alice@servicehub.test
[Notifications] POST /notifications from polls in 191ms   ← MinaAtef13's interceptor sees my X-Caller-Service
```

---

## 8. Integration with a teammate's service

**Teammate service:** Notifications Service (owner **MinaAtef13**).

**When:** `PATCH /polls/:id/close`.

**Steps** (`polls.service.ts → close()`, `votes.client.ts`, `notifications.client.ts`):
1. polls closes the poll in its own database.
2. polls → votes: `GET {VOTES_URL}/votes/results/:id` to get the final tally.
3. polls picks the winner (a tie lists every tied option; "no votes" when nobody voted).
4. polls → notifications:
```
POST {NOTIFICATIONS_URL}/notifications
Authorization: Bearer <the user's token>
X-Caller-Service: polls
Content-Type: application/json

{ "recipientId": "<poll createdBy>",
  "message": "Poll 'Which day should we hold the team demo?' closed. Winner: Wednesday (2 votes)",
  "source": "polls",
  "link": "/polls/live?pollId=<id>" }
```
Every call uses `AbortSignal.timeout(3000)`.

**When the other service is down:** both calls are best effort. If votes or notifications is unreachable, slow or answers with an error, polls logs a **warning** and the poll **still closes**: the response has `"results": null` / `"notified": false`, and the page says the notice could not be sent. Tested with both services pointed at a closed port; the close returned `200` in 0.4 s:
```
WARN [VotesClient] Votes service unreachable: fetch failed
WARN [NotificationsClient] Notifications Service unreachable, poll closed without a notice: fetch failed
```
The other way round, **votes → polls** (`polls.client.ts`) validates each ballot. If polls is down, votes answers `503` with a clear message rather than saving an unchecked vote. It never hangs or crashes.

| Closing the poll (CSR page) | Notice received (Notifications board) |
|---|---|
| ![close](screenshots/Youssefff25/integration-close-poll.png) | ![notification](screenshots/Youssefff25/integration-notification-received.png) |

---

## 9. Deployment

- **Platform:** Vercel. Each of my services runs in **its own Vercel project**, because the team's main project reached the free (Hobby) plan's limit of 12 functions per deployment:

| Vercel project | Root directory | Source |
|---|---|---|
| `service-hub-polls` | `apps/polls` | GitHub repository `MinaAtef13/service-hub-cs425`, branch `main` |
| `service-hub-votes` | `apps/votes` | GitHub repository `MinaAtef13/service-hub-cs425`, branch `main` |

  Both projects redeploy automatically on every push to `main`. The frontend and the API Gateway stay in the team's main project (`service-hub-cs425`), and the gateway forwards `/api/polls/*` and `/api/votes/*` to my two projects.
- **URLs:**

| What | URL |
|---|---|
| Frontend | https://service-hub-cs425-one.vercel.app/polls |
| polls health (direct) | https://service-hub-polls.vercel.app/polls/public/health |
| votes health (direct) | https://service-hub-votes.vercel.app/votes/public/health |
| polls health (through the gateway) | https://service-hub-cs425-one.vercel.app/api/polls/public/health |
| votes health (through the gateway) | https://service-hub-cs425-one.vercel.app/api/votes/public/health |

- **Environment variables (names only, values are set by MinaAtef13 in Vercel):**
  - `service-hub-polls`: `POLLS_DATABASE_URL`, `JWT_SECRET`, `VOTES_URL`, `NOTIFICATIONS_URL` (`POLLS_PORT` locally only)
  - `service-hub-votes`: `VOTES_DATABASE_URL`, `JWT_SECRET`, `POLLS_URL` (`VOTES_PORT` locally only)
  - gateway (main project): `POLLS_URL`, `VOTES_URL`, set as project environment variables that point to the two projects above (they are not `vercel.json` bindings).
- **Database names:** `polls` and `votes` (same Atlas cluster as the team, separate databases).
- **SSE on serverless:** Vercel functions have a maximum duration, so the browser's EventSource reconnects from time to time. This is expected: the first event after a reconnect is the current tally, and the 3 s database re-check keeps all copies of the service consistent.

---

## 10. How to run and test locally

```bash
git clone https://github.com/MinaAtef13/service-hub-cs425.git
cd service-hub-cs425
# .env in the root (never committed) with JWT_SECRET and, for my part:
#   POLLS_PORT=3019  POLLS_DATABASE_URL=…/polls  POLLS_URL=http://localhost:3019
#   VOTES_PORT=3020  VOTES_DATABASE_URL=…/votes  VOTES_URL=http://localhost:3020
#   NOTIFICATIONS_URL=http://localhost:3003
npm install
npm run dev     # starts every app, including polls and votes
```

> Note: the web app's `dev` script does not read the root `.env`. If the CSR pages show `404 Not Found` for API calls, start the stack with the gateway URL set in the shell, e.g. Git Bash: `NEXT_PUBLIC_GATEWAY_URL=http://localhost:3000/api npm run dev`, PowerShell: `$env:NEXT_PUBLIC_GATEWAY_URL='http://localhost:3000/api'; npm run dev`.

Builds and tests:
```bash
npm run build -w @service-hub/polls -w @service-hub/votes
npm run build -w @service-hub/web
npm test -w @service-hub/web
```

Quick API test through the gateway:
```bash
TOKEN=$(curl -s -X POST localhost:3000/api/auth/login -H 'content-type: application/json' \
  -d '{"email":"alice@test.dev","password":"password"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).accessToken')
curl -s localhost:3000/api/polls/public/health
curl -s -X POST localhost:3000/api/polls -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"question":"Lunch?","options":["Pizza","Sushi"]}'
curl -s -X POST localhost:3000/api/votes -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"pollId":"<id>","optionId":"o1"}'
curl -N "localhost:3000/api/votes/stream/<id>?access_token=$TOKEN"     # live SSE
curl -s -X PATCH localhost:3000/api/polls/<id>/close -H "Authorization: Bearer $TOKEN"
```

In the browser: http://localhost:3004 → **Login** (any email, password `password`) → **Polls** → *Live polls*. To see the real-time feature, use a second (private) window logged in with another email.

All screenshots are in [`docs/screenshots/Youssefff25/`](screenshots/Youssefff25/): the four pages, SSE in two windows, and the integration (poll closed → notice received).
