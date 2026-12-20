# thelinkedlist111: Chat & Presence services

CS425 Service-Oriented Computing, ServiceHub team project. Individual part of **thelinkedlist111**.

| | |
|---|---|
| Services | **chat** (port 3013), **presence** (port 3014) |
| Real-time feature | **HTTP long polling**: chat messages are delivered as soon as they are sent |
| Frontend area | `apps/web/app/chat/` → `/chat`, `/chat/live`, `/chat/board`, `/chat/stats` |
| Teammate integration | chat → **Projects Service** (houssenii) |

---

## 1. Overview

**Chat Service (`apps/chat`)** stores chat **channels** and their **messages** in its own MongoDB database `chat`.
A channel is either free-standing (it has a name you choose) or belongs to exactly one project (its name comes from the Projects Service).
Messages are delivered to every open browser window in real time with HTTP long polling.

**Presence Service (`apps/presence`)** knows **who is online**. Every open chat page sends a heartbeat every 20 seconds; a user counts as online for 60 seconds after their last heartbeat. It has its own MongoDB database `presence`.
The chat service asks presence which members of a channel are online, so the chat page can show "Online here: ...".

Both services sit behind the shared API Gateway (`/api/chat/*`, `/api/presence/*`) and check the JWT issued by the shared Auth Service.

---

## 2. Architecture

```mermaid
flowchart LR
    B[Browser<br/>Next.js pages /chat/*] -->|/api/chat/*, /api/presence/*<br/>Bearer token| GW[API Gateway :3000]
    NX[Next.js server :3004<br/>SSR / ISR] -->|serverFetch| GW
    GW -->|/chat/*| CHAT[Chat Service :3013]
    GW -->|/presence/*| PRES[Presence Service :3014]
    CHAT -->|GET /projects/:id<br/>X-Caller-Service: chat| PROJ[Projects Service :3011<br/>houssenii]
    CHAT -->|GET /presence/online<br/>X-Caller-Service: chat| PRES
    CHAT --> CDB[(MongoDB<br/>database: chat)]
    PRES --> PDB[(MongoDB<br/>database: presence)]
    AUTH[Auth Service :3001] -.->|issues JWT signed with JWT_SECRET| B
```

- Service-to-service calls go **directly** to the other service (not through the gateway), forward the caller's `Authorization` header, add `X-Caller-Service: chat`, and time out after 3 seconds.
- Each service owns its database; no service reads another service's database.

---

## 3. API endpoints

All routes except `/public/*` need `Authorization: Bearer <token>` (get one from `POST /api/auth/login`). Through the gateway, prefix every path with `/api` (for example `GET http://localhost:3000/api/chat/channels`).

### chat (prefix `/chat`)

| Method | Path | Purpose |
|---|---|---|
| GET | `/chat/public/health` | health check (open) |
| GET | `/chat/public/stats` | channel / message counts for the ISR page (open) |
| GET | `/chat/channels` | list channels, newest first, each with its message count and last message |
| POST | `/chat/channels` | create a channel `{ name }` or `{ projectId }` (name then comes from the Projects Service) |
| GET | `/chat/channels/:id/messages?limit=50` | message history (newest `limit`, returned oldest → newest; 1–200, default 50) |
| POST | `/chat/channels/:id/messages` | send `{ body }` (max 1000 chars); `senderId` = the token's email; spam limit 5 messages per 10 s per user |
| GET | `/chat/channels/:id/messages/poll?after=<ISO date>` | **long poll**: waits up to 25 s for messages newer than `after` |
| GET | `/chat/channels/:id/online` | members of this channel who are online (asks the presence service) |
| GET | `/chat/me` | `{ email, admin }`: the live page shows the admin tools when `admin` is true |
| GET | `/chat/channels/:id/moderation` | **admin only**: `{ muted: [{ email, until }], kicked: [email] }` |
| POST | `/chat/channels/:id/mute` | **admin only**: `{ email, minutes }` (1–1440): the user can read but not send here until then |
| POST | `/chat/channels/:id/unmute` | **admin only**: `{ email }` |
| POST | `/chat/channels/:id/kick` | **admin only**: `{ email }`: the user can no longer see, read, poll or send in this channel |
| POST | `/chat/channels/:id/unkick` | **admin only**: `{ email }`: lets the user back in |

**GET /chat/public/health** → `200`
```json
{ "status": "ok", "service": "chat" }
```

**GET /chat/public/stats** → `200`
```json
{ "channels": 2, "projectChannels": 1, "messages": 3, "messagesLast24h": 3, "senders": 1, "generatedAt": "2026-12-20T14:39:02.108Z" }
```

**GET /chat/channels** → `200`
```json
[
  {
    "_id": "6b27e7c7aca601683323b349",
    "name": "CS425 Final Project",
    "projectId": "6b27e7c1ee5bc64db0f77701",
    "createdBy": "alice@example.com",
    "createdAt": "2026-12-20T14:35:51.482Z",
    "messageCount": 1,
    "lastMessage": { "body": "Kick-off for the CS425 final project channel", "senderId": "alice@example.com", "createdAt": "2026-12-20T14:37:04.017Z" }
  },
  {
    "_id": "6b27e7a8aca601683323b30e",
    "name": "general",
    "projectId": null,
    "createdBy": "alice@example.com",
    "createdAt": "2026-12-20T14:35:20.238Z",
    "messageCount": 2,
    "lastMessage": { "body": "Reply from window 2 - arrived without a reload", "senderId": "alice@example.com", "createdAt": "2026-12-20T14:38:07.263Z" }
  }
]
```

**POST /chat/channels** (free-standing)
```json
{ "name": "general" }
```
→ `201`
```json
{ "_id": "6b27e7a8aca601683323b30e", "name": "general", "projectId": null, "createdBy": "alice@example.com", "createdAt": "2026-12-20T14:35:20.238Z", "__v": 0 }
```

**POST /chat/channels** (project channel)
```json
{ "projectId": "6b27e7c1ee5bc64db0f77701" }
```
→ `201` (the name was read from the Projects Service)
```json
{ "_id": "6b27e7c7aca601683323b349", "name": "CS425 Final Project", "projectId": "6b27e7c1ee5bc64db0f77701", "createdBy": "alice@example.com", "createdAt": "2026-12-20T14:35:51.482Z", "__v": 0 }
```
Errors: `400 {"message":"Project does not exist"}` · `409 {"message":"This project already has a channel"}` · `503 {"message":"Projects Service unavailable"}` · `400` when neither `name` nor `projectId` is given.

**GET /chat/channels/6b27e7a8aca601683323b30e/messages?limit=1** → `200`
```json
[
  { "_id": "6b27e84faca601683323b487", "channelId": "6b27e7a8aca601683323b30e", "senderId": "alice@example.com", "body": "Reply from window 2 - arrived without a reload", "createdAt": "2026-12-20T14:38:07.263Z", "__v": 0 }
]
```
Errors: `400` bad channel id or `limit` outside 1–200 · `404 {"message":"Channel not found"}`.

**POST /chat/channels/6b27e7a8aca601683323b30e/messages**
```json
{ "body": "Reply from window 2 - arrived without a reload" }
```
→ `201`
```json
{ "_id": "6b27e84faca601683323b487", "channelId": "6b27e7a8aca601683323b30e", "senderId": "alice@example.com", "body": "Reply from window 2 - arrived without a reload", "createdAt": "2026-12-20T14:38:07.263Z", "__v": 0 }
```
Errors: `400` empty body or more than 1000 characters · `429` spam limit (below).

**Spam limit.** One user may send at most **5 messages every 10 seconds** (all channels together). The 6th gets
```json
{ "statusCode": 429, "message": "You are sending messages too fast: at most 5 messages every 10 seconds. Wait a few seconds and try again." }
```
and is not saved; the live page shows that text and keeps what was typed. The count is a MongoDB query on the user's recent messages (index `{ senderId: 1, createdAt: -1 }`), not a counter in memory, so it holds across every copy of the service on Vercel.

**Chat admin: mute and kick.** The chat has one hard-coded admin, **`max@msa.com`** (list in `apps/chat/src/admin.ts`). Max logs in like everyone else (Auth Service demo login); only the chat gives him extra rights, and only these two:

| Action | Effect on the user, in that one channel | What the user gets |
|---|---|---|
| **mute** for N minutes | can still read, cannot send; ends by itself | `403` "A chat admin muted you in this channel. You can write again in N minute(s)." |
| **kick** | channel disappears from their list; history, poll, online and send all refused; an open long poll ends at once | `403` "You were removed from this channel by a chat admin" |

Everyone else calling the moderation routes gets `403 {"message":"Only a chat admin can do this"}` (`ChatAdminGuard`). An admin cannot be muted or kicked (`400`). Emails are compared lower-cased. On `/chat/live`, Max sees an **Admin tools** box under the messages (user email with suggestions, duration, Mute, Kick, and the lists of muted and kicked users with Unmute / Let back in).

**GET /chat/channels/6b27e7a8aca601683323b30e/messages/poll?after=2026-12-20T14:35:35.000Z**
→ `200` as soon as a newer message exists (here after ~1.5 s):
```json
[
  { "_id": "6b27e84faca601683323b487", "channelId": "6b27e7a8aca601683323b30e", "senderId": "alice@example.com", "body": "Reply from window 2 - arrived without a reload", "createdAt": "2026-12-20T14:38:07.263Z", "__v": 0 }
]
```
→ `200 []` after 25 s if nothing new arrived. `400` if `after` is not a date. Response header `X-Response-Time` shows how long the server held the request.

**GET /chat/channels/6b27e7a8aca601683323b30e/online** → `200`
```json
{ "channelId": "6b27e7a8aca601683323b30e", "presenceAvailable": true, "online": [ { "email": "alice@example.com", "lastSeen": "2026-12-20T14:39:01.849Z" } ] }
```
When presence is down: `{ "channelId": "...", "presenceAvailable": false, "online": [] }` (still `200`, so the chat page keeps working).

### presence (prefix `/presence`)

| Method | Path | Purpose |
|---|---|---|
| GET | `/presence/public/health` | health check (open) |
| GET | `/presence/public/stats` | online count for the ISR page (open) |
| POST | `/presence/heartbeat` | mark the token's user online now (browser sends it every 20 s) |
| GET | `/presence/online` | users seen in the last 60 s |
| GET | `/presence/users/:email` | `{ email, online, lastSeen }` for one user |

**GET /presence/public/health** → `200`
```json
{ "status": "ok", "service": "presence" }
```

**GET /presence/public/stats** → `200`
```json
{ "online": 1, "knownUsers": 1, "onlineWindowSeconds": 60, "generatedAt": "2026-12-20T14:39:02.122Z" }
```

**POST /presence/heartbeat** with body `{}` (optional `{ "userAgent": "..." }`) → `200`
```json
{ "email": "alice@example.com", "online": true, "lastSeen": "2026-12-20T14:39:01.984Z" }
```

**GET /presence/online** → `200`
```json
[ { "email": "alice@example.com", "lastSeen": "2026-12-20T14:39:01.984Z" } ]
```

**GET /presence/users/alice@example.com** → `200`
```json
{ "email": "alice@example.com", "online": true, "lastSeen": "2026-12-20T14:39:01.984Z" }
```
A user who never sent a heartbeat: `{ "email": "nobody@example.com", "online": false, "lastSeen": null }`. Not an email address: `400`.

---

## 4. Database schemas

**Database `chat`** (`CHAT_DATABASE_URL`)

| Collection | Field | Type | Notes |
|---|---|---|---|
| `channels` | `name` | string | required, max 80 |
| | `projectId` | string \| null | unique among channels that have one (one channel per project) |
| | `createdBy` | string | email from the token |
| | `muted` | `[{ email, until }]` | set by a chat admin, default `[]` |
| | `kicked` | string[] | lower-cased emails, set by a chat admin, default `[]` |
| | `createdAt` | Date | set automatically |
| `messages` | `channelId` | ObjectId → channels | required |
| | `senderId` | string | email from the token |
| | `body` | string | required, max 1000 |
| | `createdAt` | Date | set automatically |

Indexes: `messages { channelId: 1, createdAt: 1 }` (history and long-poll queries), `messages { senderId: 1, createdAt: -1 }` (spam limit), `channels { projectId: 1 }` unique, partial (only string projectIds).

**Database `presence`** (`PRESENCE_DATABASE_URL`)

| Collection | Field | Type | Notes |
|---|---|---|---|
| `presences` | `email` | string | unique, lower-case |
| | `lastSeen` | Date | indexed; updated by every heartbeat |
| | `userAgent` | string | browser that sent the last heartbeat |

---

## 5. Real-time feature: HTTP long polling

**What:** new chat messages appear in every open window about one second (or less) after they are sent.

**Why long polling:** chat needs low latency, but messages are not constant. Long polling keeps a normal HTTP request open until there is something to say, so it feels instant without a WebSocket server. It is plain HTTP, so it passes through the API Gateway (which streams responses) and works on serverless hosting (Vercel), where WebSockets do not.

**How it works (server, `apps/chat/src/chat.service.ts` → `poll()`):**
1. `GET /chat/channels/:id/messages/poll?after=<newest createdAt the client has>`
2. Query MongoDB for messages with `createdAt > after`. If there are any, answer `200 [messages]` at once.
3. Otherwise wait up to 1 s, then query again. The wait ends early if a message is sent to this channel in the same process (an `EventEmitter` wakes the waiting requests).
4. After 25 s with nothing new, answer `200 []`.
5. If the client disconnects (the response's `close` event), the loop stops, so no work is wasted. (`res.on('close')` is used rather than `req.on('close')`, because in current Node versions the request's close event fires as soon as the request body has been read.)

Because the source of truth is MongoDB and not process memory, this works when Vercel runs several copies of the chat service: a message saved by one copy is found by the 1-second check in every other copy.

**How it works (browser, `apps/web/app/chat/live/page.tsx`):**
```
after = newest message from history (or 1970 if the channel is empty)
while (page is open):
    messages = await apiFetch(poll url with after)    // request stays pending
    append messages (skipping ones already shown); after = newest.createdAt
    on error: wait 2 s and try again
```

```mermaid
sequenceDiagram
    participant W2 as Window 2 (reader)
    participant GW as API Gateway
    participant C as Chat Service
    participant DB as MongoDB (chat)
    participant W1 as Window 1 (writer)
    W2->>GW: GET /api/chat/channels/:id/messages/poll?after=T
    GW->>C: GET /chat/channels/:id/messages/poll?after=T
    loop every 1 s, up to 25 s
        C->>DB: find createdAt > T
        DB-->>C: []
    end
    W1->>GW: POST /api/chat/channels/:id/messages {body}
    GW->>C: POST /chat/channels/:id/messages
    C->>DB: insert message
    C-->>C: EventEmitter wakes the waiting poll
    C->>DB: find createdAt > T
    DB-->>C: [new message]
    C-->>GW: 200 [new message]
    GW-->>W2: 200 [new message]
    W2->>GW: next poll with after = new message's createdAt
```

**How to test:** open `/chat/live` in two windows on the same channel. Send a message in one; the other shows it within about a second. In DevTools → Network, the `poll?after=...` request stays *pending* until a message arrives (or for 25 s), then a new one starts. Screenshots: `screenshots/thelinkedlist111/02-chat-live-csr-window1.jpg` and `03-chat-live-csr-window2.jpg`.

Measured locally: a message sent 1.5 s after the poll started was delivered after 1534 ms; an empty poll returned `[]` after 25015 ms; a poll cancelled by the client after 1.5 s stopped on the server after 1507 ms.

---

## 6. Next.js pages

| Page | File | Method | Why |
|---|---|---|---|
| `/chat` | `apps/web/app/chat/page.tsx` | **SSG** (`dynamic = 'force-static'`) | The description and links are the same for everyone and only change with the code, so they are built once. |
| `/chat/live` | `apps/web/app/chat/live/page.tsx` | **CSR** (`'use client'`) | Depends on the logged-in user and changes every second (long polling, heartbeats, sending messages), so it runs in the browser. Shows "Log in first" without a token. |
| `/chat/board` | `apps/web/app/chat/board/page.tsx` | **SSR** (`dynamic = 'force-dynamic'`) | Private data (needs the token cookie) that should be current on every visit: channels with their last message, and who is online. |
| `/chat/stats` | `apps/web/app/chat/stats/page.tsx` | **ISR** (`revalidate = 60`) | Totals from the open `/public/stats` endpoints do not need to be live to the second; caching for 60 s makes the page fast and cheap. |

Every page shows its rendering method in a tag, and every server-side fetch handles `null` (service down) so the site still builds and renders.

---

## 7. NestJS building blocks

| Block | chat | presence |
|---|---|---|
| Module | `apps/chat/src/app.module.ts` | `apps/presence/src/app.module.ts` |
| Controller | `chat.controller.ts` (`ChatController`) | `presence.controller.ts` (`PresenceController`) |
| Service | `chat.service.ts` (`ChatService`: channels, messages, spam limit → 429, long poll, stats) | `presence.service.ts` (`PresenceService`: heartbeat upsert, online window) |
| DTOs (`class-validator`) | `dto.ts`: `CreateChannelDto` (name required unless projectId; `@IsMongoId` projectId), `SendMessageDto` (1–1000 chars) | `dto.ts`: `HeartbeatDto` (optional userAgent, max 300) |
| Global pipe | `ValidationPipe({ whitelist: true, transform: true })` in `main.ts` | same, in `main.ts` |
| Custom pipes | `parse.pipe.ts`: `ParseObjectIdPipe` (channel ids → 400 if invalid), `ParseLimitPipe` (`?limit` 1–200, default 50), `ParseAfterDatePipe` (`?after` → `Date`, 400 if invalid) | `parse-email.pipe.ts`: `ParseEmailPipe` (decodes, trims, lower-cases, 400 if not an email) |
| Interceptor | `response-time.interceptor.ts`: logs every request and sets `X-Response-Time` (shows how long a long poll was held) | `caller-log.interceptor.ts`: logs the caller (`X-Caller-Service`, e.g. `from=chat`) and duration, sets `X-Response-Time` |
| Guard | `jwt-auth.guard.ts`: verifies the bearer JWT with `JWT_SECRET`, sets `request.user = { id, email, role }`; `@Public()` (`public.decorator.ts`) opens `/public/*`; `chat-admin.guard.ts`: `ChatAdminGuard` lets only chat admins (`admin.ts`) use the mute / kick routes (403 otherwise) | same idea, own implementation in `apps/presence/src/jwt-auth.guard.ts` + `public.decorator.ts` |
| Schemas | `channel.schema.ts`, `message.schema.ts` | `presence.schema.ts` |
| HTTP clients | `projects.client.ts` (teammate integration), `presence.client.ts` | – |

---

## 8. Integration with a teammate's service

**chat → Projects Service (owner: houssenii)**, in `apps/chat/src/projects.client.ts`.

When `POST /chat/channels` has a `projectId`, chat calls:

```
GET {PROJECTS_URL}/projects/:projectId
Authorization: <the caller's bearer token, forwarded>
X-Caller-Service: chat
(timeout 3 s via AbortSignal.timeout(3000))
```

| Projects Service answers | Chat does |
|---|---|
| `200 { _id, name, ... }` | creates the channel with `name = project.name` and keeps `projectId` |
| `404` or `400` | `400 Project does not exist` |
| no answer / network error / timeout / other error | `503 Projects Service unavailable` |

Channels **without** a projectId never call the Projects Service, so they keep working while it is down. A second channel for the same project is refused with `409`.

Tested: with the real projects service (`201`, name "CS425 Final Project", screenshot `04-integration-project-channel.jpg`), with an unknown id (`400 Project does not exist`), and with the projects service unreachable (`503 Projects Service unavailable`, while `{ "name": "still-works" }` still returned `201`).

**chat → presence** (both my own services, not the teammate integration): `GET {PRESENCE_URL}/presence/online` with the same headers and timeout; when presence is down `/chat/channels/:id/online` answers `presenceAvailable: false` instead of failing.

---

## 9. Deployment

Platform: **Vercel**, from this repository's `vercel.json` (multi-service). Every push to `main` redeploys.
`vercel.json` has the entries `chat` (`apps/chat`, nestjs) and `presence` (`apps/presence`, nestjs), plus gateway bindings `CHAT_URL` and `PRESENCE_URL`.

| What | URL |
|---|---|
| Frontend | https://service-hub-cs425-one.vercel.app/chat |
| Chat health | https://service-hub-cs425-one.vercel.app/api/chat/public/health |
| Presence health | https://service-hub-cs425-one.vercel.app/api/presence/public/health |

(The health URLs answer once MinaAtef13 has set the environment variables below in the Vercel project.)

Environment variables (names only):

| Service | Reads |
|---|---|
| chat | `CHAT_DATABASE_URL` (database name `chat`), `JWT_SECRET`, `PROJECTS_URL`, `PRESENCE_URL`, `CHAT_PORT` (local only) |
| presence | `PRESENCE_DATABASE_URL` (database name `presence`), `JWT_SECRET`, `PRESENCE_PORT` (local only) |
| gateway (binding) | `CHAT_URL`, `PRESENCE_URL` |

---

## 10. How to run and test locally

```
git clone https://github.com/MinaAtef13/service-hub-cs425.git
cd service-hub-cs425
copy .env.example .env          # then set JWT_SECRET
docker compose up -d            # local MongoDB (databases chat and presence are created automatically)
npm install
npm run dev                     # or only what this part needs:
node scripts/dev.mjs auth gateway projects chat presence web
```

Open http://localhost:3004 → **Login** (any email, password `password`) → **Chat**.

Quick API check through the gateway:
```
curl http://localhost:3000/api/chat/public/health
curl http://localhost:3000/api/presence/public/health
```

Builds and tests:
```
npm run build -w @service-hub/chat -w @service-hub/presence
npm run build -w @service-hub/web
npm test -w @service-hub/web
```

Test the long polling: open `/chat/live` in two windows, pick the same channel, send a message in one, and watch it appear in the other.

### Screenshots (`docs/screenshots/thelinkedlist111/`)

| | |
|---|---|
| SSG overview `/chat` | ![SSG](screenshots/thelinkedlist111/01-chat-ssg.jpg) |
| CSR live chat, window 1 (received the reply from window 2) | ![Window 1](screenshots/thelinkedlist111/02-chat-live-csr-window1.jpg) |
| CSR live chat, window 2 (sent the reply) | ![Window 2](screenshots/thelinkedlist111/03-chat-live-csr-window2.jpg) |
| Integration: channel named from the Projects Service | ![Integration](screenshots/thelinkedlist111/04-integration-project-channel.jpg) |
| SSR board `/chat/board` | ![SSR](screenshots/thelinkedlist111/05-chat-board-ssr.jpg) |
| ISR stats `/chat/stats` | ![ISR](screenshots/thelinkedlist111/06-chat-stats-isr.jpg) |
