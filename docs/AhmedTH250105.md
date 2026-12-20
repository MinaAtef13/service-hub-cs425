# AhmedTH250105: Meetings & Webhooks

## 1. Overview

This part owns two NestJS services:

- **Meetings** (`apps/meetings`, port 3017) stores scheduled and cancelled team meetings. It validates meeting data, filters meetings for the logged-in user, emits `meeting.scheduled` and `meeting.cancelled`, and sends attendee notifications.
- **Webhooks** (`apps/webhooks`, port 3018) stores webhook subscriptions, delivers signed meeting events, retries failed deliveries, records every attempt, and receives events in a built-in inbox.

The frontend area is `apps/web/app/meetings`. It provides SSG, CSR, SSR, and ISR pages for the meetings feature.

## 2. Architecture

```mermaid
flowchart LR
    Browser --> Web["Next.js /meetings"]
    Web --> Gateway["API Gateway :3000"]
    Gateway --> Meetings["Meetings :3017"]
    Gateway --> Webhooks["Webhooks :3018"]
    Meetings --> MeetingsDB[(meetings database)]
    Webhooks --> WebhooksDB[(webhooks database)]
    Meetings -->|"direct POST + bearer token"| Notifications["Notifications Service"]
    Meetings -->|"direct POST + bearer token"| Webhooks
    Webhooks -->|"signed POST + retries"| Subscriber["Subscriber URL / built-in inbox"]
```

The browser uses the API Gateway. The meetings service calls the notifications and webhooks services directly, with the caller's bearer token and `X-Caller-Service: meetings`.

## 3. API endpoints

All protected routes require `Authorization: Bearer <token>`. Public routes do not.

### Meetings service

| Method and path | Purpose | Request example | Response example |
|---|---|---|---|
| `GET /meetings/public/health` | Health check | No body | `{"status":"ok","service":"meetings"}` |
| `GET /meetings/public/stats` | Counts for ISR | No body | `{"upcoming":1,"cancelled":0,"generatedAt":"2026-12-20T14:00:00.000Z"}` |
| `GET /meetings?from=2026-12-20T00:00:00Z&to=2026-12-31T23:59:59Z` | Meetings for the logged-in user in a time range | Header: bearer token | `[{"_id":"6b27e226f1d427e7a543b085","title":"Demo meeting","startsAt":"2026-12-21T14:00:00.000Z","durationMinutes":30,"attendees":["member@servicehub.dev"],"organizerId":"member@servicehub.dev","projectId":null,"status":"scheduled"}]` |
| `GET /meetings/:id` | One meeting | `GET /meetings/6b27e226f1d427e7a543b085` | `{"_id":"6b27e226f1d427e7a543b085","title":"Demo meeting","startsAt":"2026-12-21T14:00:00.000Z","durationMinutes":30,"attendees":["member@servicehub.dev"],"organizerId":"member@servicehub.dev","status":"scheduled"}` |
| `POST /meetings` | Schedule and emit `meeting.scheduled` | `{"title":"Demo meeting","startsAt":"2026-12-21T16:00:00Z","durationMinutes":30,"attendees":["member@servicehub.dev"]}` | `{"_id":"6b27e226f1d427e7a543b085","title":"Demo meeting","startsAt":"2026-12-21T14:00:00.000Z","durationMinutes":30,"attendees":["member@servicehub.dev"],"organizerId":"member@servicehub.dev","projectId":null,"status":"scheduled"}` |
| `PATCH /meetings/:id/cancel` | Cancel and emit `meeting.cancelled` | `PATCH /meetings/6b27e226f1d427e7a543b085/cancel` | `{"_id":"6b27e226f1d427e7a543b085","title":"Demo meeting","status":"cancelled"}` |

### Webhooks service

| Method and path | Purpose | Request example | Response example |
|---|---|---|---|
| `GET /webhooks/public/health` | Health check | No body | `{"status":"ok","service":"webhooks"}` |
| `GET /webhooks/public/stats` | Counts for ISR | No body | `{"subscriptions":1,"deliveries":1,"inbox":1,"generatedAt":"2026-12-20T14:00:00.000Z"}` |
| `GET /webhooks/subscriptions` | List subscriptions; secrets are omitted | Bearer token | `[{"_id":"6b27e217160382a13ef17099","url":"http://localhost:3018/webhooks/public/inbox/6b27e217160382a13ef17099","events":["meeting.scheduled","meeting.cancelled"],"active":true,"createdBy":"member@servicehub.dev"}]` |
| `POST /webhooks/subscriptions` | Subscribe; secret is returned once | `{"url":"http://localhost:3018/webhooks/public/inbox/pending","events":["meeting.scheduled","meeting.cancelled"]}` | `{"_id":"6b27e217160382a13ef17099","url":"http://localhost:3018/webhooks/public/inbox/6b27e217160382a13ef17099","events":["meeting.scheduled","meeting.cancelled"],"secret":"example-returned-once-secret","active":true,"createdBy":"member@servicehub.dev"}` |
| `DELETE /webhooks/subscriptions/:id` | Unsubscribe | `DELETE /webhooks/subscriptions/6b27e217160382a13ef17099` | `{"deleted":true}` |
| `POST /webhooks/dispatch` | Deliver one event to matching subscribers | `{"event":"meeting.scheduled","payload":{"title":"Demo meeting","status":"scheduled"}}` | `{"eventId":"9d8c249a-41ef-4eeb-9ef9-39b52ce173f7","delivered":1,"results":[{"subscriptionId":"6b27e217160382a13ef17099","attempt":1,"statusCode":201,"ok":true,"error":null}]}` |
| `GET /webhooks/deliveries?limit=50` | Delivery attempt log | Bearer token | `[{"_id":"6b27e226f1d427e7a543b090","subscriptionId":"6b27e217160382a13ef17099","event":"meeting.scheduled","eventId":"9d8c249a-41ef-4eeb-9ef9-39b52ce173f7","attempt":1,"statusCode":201,"ok":true,"error":null}]` |
| `POST /webhooks/public/inbox/:subscriptionId` | Built-in receiver; verifies the exact raw body | Header `X-ServiceHub-Signature: sha256=<hex>` and body `{"id":"...","event":"meeting.scheduled","occurredAt":"...","payload":{}}` | `{"status":"ok","event":"meeting.scheduled"}` |
| `GET /webhooks/inbox` | Events received by the built-in receiver | Bearer token | `[{"_id":"6b27e226f1d427e7a543b091","subscriptionId":"6b27e217160382a13ef17099","event":"meeting.scheduled","payload":{"event":"meeting.scheduled"},"signatureValid":true,"receivedAt":"2026-12-20T14:11:50.205Z"}]` |

## 4. Database schemas

### Meetings database

Collection **`meetings`**:

- `title` string, required
- `startsAt` Date, required
- `durationMinutes` number 5–480
- `attendees` array of email strings
- `organizerId` email string
- `projectId` string or `null`
- `status` `scheduled` or `cancelled`
- `createdAt`, `updatedAt`

### Webhooks database

Collection **`subscriptions`**:

- `url`, `events`, `secret`, `active`, `createdBy`
- `createdAt`, `updatedAt`

Collection **`deliveries`**:

- `subscriptionId`, `event`, `eventId`, `attempt`
- `statusCode`, `ok`, `error`
- `createdAt`, `updatedAt`

Collection **`inbox`**:

- `subscriptionId`, `event`, `payload`, `signatureValid`, `receivedAt`

Database names used locally and in deployment are `meetings` and `webhooks`.

## 5. Real-time feature: Webhooks

Webhooks were chosen because meeting events are push events for external systems. They need no browser connection, timer, or client-side polling.

```mermaid
sequenceDiagram
    participant User
    participant Meetings
    participant Webhooks
    participant Subscriber
    participant Inbox

    User->>Meetings: POST /meetings
    Meetings->>Meetings: Save meeting
    Meetings->>Webhooks: POST /webhooks/dispatch
    Webhooks->>Webhooks: Find matching subscriptions
    Webhooks->>Subscriber: POST exact JSON + HMAC signature
    Subscriber-->>Webhooks: 2xx or failure
    Webhooks->>Webhooks: Save attempt; retry after 1 s, then 3 s
    Webhooks->>Inbox: Built-in receiver verifies rawBody
    Inbox-->>Webhooks: 200
    Webhooks-->>Meetings: Delivery summary
```

The exact JSON string is created once with `JSON.stringify`, sent as the request body, and signed with HMAC-SHA256 over those exact bytes. The receiver uses `NestFactory.create(..., { rawBody: true })`, reads `req.rawBody`, and uses `crypto.timingSafeEqual`.

To test:

1. Open `/meetings/live` and log in.
2. Click **Subscribe built-in inbox**.
3. Schedule a meeting.
4. The delivery log shows an attempt with status 201 and `ok`.
5. The built-in inbox shows `meeting.scheduled` with `signature valid`.
6. Click **Refresh now** to inspect the latest data. The page intentionally has no timed polling.

## 6. Next.js pages

| Page | Rendering method | Reason |
|---|---|---|
| `/meetings` | SSG (`force-static`) | The overview and signature explanation are static and can be pre-rendered at build time. |
| `/meetings/live` | CSR (`'use client'`) | It needs the browser token, form state, manual refresh, and immediate display of delivery and inbox data. |
| `/meetings/board` | SSR (`force-dynamic`) | It uses the token cookie and renders the logged-in user's current meetings per request. |
| `/meetings/stats` | ISR (`revalidate = 60`) | Counts change slowly and can be cached for 60 seconds. |

The CSR page uses `apiFetch`, `getToken`, and manual refresh. It does not use a timed polling interval.

## 7. NestJS components

| Component | Meetings | Webhooks |
|---|---|---|
| Controller | `apps/meetings/src/meetings.controller.ts` | `apps/webhooks/src/webhooks.controller.ts` |
| Service | `apps/meetings/src/meetings.service.ts` | `apps/webhooks/src/webhooks.service.ts` |
| Module | `apps/meetings/src/app.module.ts` | `apps/webhooks/src/app.module.ts` |
| DTO | `apps/meetings/src/dto.ts` | `apps/webhooks/src/dto.ts` |
| Custom pipe | `apps/meetings/src/parse-object-id.pipe.ts` | `apps/webhooks/src/parse-object-id.pipe.ts` |
| Custom interceptor | `apps/meetings/src/request-log.interceptor.ts` | `apps/webhooks/src/request-log.interceptor.ts` |
| JWT guard | `apps/meetings/src/jwt-auth.guard.ts` | `apps/webhooks/src/jwt-auth.guard.ts` |
| Public metadata | `apps/meetings/src/public.decorator.ts` | `apps/webhooks/src/public.decorator.ts` |
| Integration client | `apps/meetings/src/integrations.client.ts` | N/A |

The global `ValidationPipe` is enabled in both `main.ts` files. Both services use their own guard on every protected route and mark public health/stats/inbox routes with `@Public()`.

## 8. Integration with Notifications

The meetings service integrates directly with the **Notifications Service** owned by MinaAtef13.

For every attendee, after a meeting is scheduled or cancelled, it sends:

```json
{
  "recipientId": "member@servicehub.dev",
  "message": "Meeting 'Demo meeting' on 2026-12-21T14:00:00.000Z (scheduled)",
  "source": "meetings",
  "link": "/meetings/live"
}
```

Headers:

```text
Authorization: Bearer <the user's token>
X-Caller-Service: meetings
```

The request uses a 3-second timeout. If notifications is down or rejects a request, the meetings service logs a warning and keeps the meeting saved. The same failure rule applies to webhooks dispatch.

## 9. Deployment

Platform: **Vercel**, using `vercel.json`.

| Item | URL |
|---|---|
| Frontend | https://service-hub-cs425-one.vercel.app |
| Meetings health | https://service-hub-cs425-one.vercel.app/api/meetings/public/health |
| Webhooks health | https://service-hub-cs425-one.vercel.app/api/webhooks/public/health |

The production health URLs were checked after the push. Vercel returned `FUNCTION_INVOCATION_FAILED`, which means the deployment needs the required Vercel environment variables set by MinaAtef13.

Environment variable names read by the services:

- `JWT_SECRET`
- `MEETINGS_PORT`
- `MEETINGS_DATABASE_URL`
- `MEETINGS_URL`
- `WEBHOOKS_PORT`
- `WEBHOOKS_DATABASE_URL`
- `WEBHOOKS_URL`
- `WEBHOOKS_PUBLIC_URL` — public gateway base URL used for the built-in inbox
- `NOTIFICATIONS_URL`
- `PROJECTS_URL` (optional)

No connection string or secret is stored in this document or Git.

## 10. Run and test locally

```powershell
docker compose up -d
npm install
npm run dev
```

Open http://localhost:3004, log in with any email and password `password`, then open `/meetings/live`.

Health checks:

```powershell
curl.exe http://localhost:3017/meetings/public/health
curl.exe http://localhost:3018/webhooks/public/health
```

Build and test:

```powershell
npm run build -w @service-hub/meetings -w @service-hub/webhooks
npm run build -w @service-hub/web
npm test -w @service-hub/web
```

Screenshots:

![Meetings overview](screenshots/AhmedTH250105/01-meetings-overview.png)

![Live meetings page](screenshots/AhmedTH250105/02-meetings-live.png)

![SSR meetings board](screenshots/AhmedTH250105/03-meetings-board.png)

![ISR meetings stats](screenshots/AhmedTH250105/04-meetings-stats.png)

![Webhook delivery and inbox in window one](screenshots/AhmedTH250105/05-live-window-one.png)

![Webhook delivery and inbox in window two](screenshots/AhmedTH250105/06-live-window-two.png)

![Notifications integration](screenshots/AhmedTH250105/07-notification-integration.png)
