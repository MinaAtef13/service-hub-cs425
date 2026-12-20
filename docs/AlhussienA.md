# AlhussienA: Documents and Activity

## 1. Overview

The **Documents Service** stores markdown notes attached to projects. Each document records its author and version; edits increment the version. The **Activity Service** stores document events and imports task changes from MinaAtef13's Tasks Service. The browser requests new activity every five seconds using HTTP short polling.

## 2. Architecture

```mermaid
flowchart LR
  Browser[Next.js browser pages] --> Gateway[API Gateway]
  Gateway --> Documents[Documents Service :3015]
  Gateway --> Activity[Activity Service :3016]
  Documents --> DocumentsDB[(MongoDB: documents)]
  Activity --> ActivityDB[(MongoDB: activity)]
  Documents -->|document event; forwards Authorization| Activity
  Activity -->|GET /tasks; forwards Authorization| Tasks[Tasks Service :3002]
  Browser -->|polls every 5 seconds| Gateway
```

Both services verify bearer JWTs with `JWT_SECRET`. Their public health and statistics endpoints are intentionally open; other routes require a token.

## 3. API endpoints

Examples use the gateway prefix `http://localhost:3000/api`. Protected requests include `Authorization: Bearer <token>`. IDs and dates below are illustrative.

### Documents Service

| Method and path | Purpose | Request example | Response example |
|---|---|---|---|
| `GET /documents/public/health` | Public health check | No body | `{"status":"ok","service":"documents"}` |
| `GET /documents/public/stats` | Public ISR counts | No body | `{"total":12,"generatedAt":"2026-12-20T14:00:00.000Z"}` |
| `GET /documents?projectId=project-42` | List documents, without content; `projectId` is optional | `GET /api/documents?projectId=project-42` with bearer token | `[{"_id":"675a00000000000000000001","title":"Release notes","projectId":"project-42","projectName":null,"authorId":"alhussien@example.com","version":2,"createdAt":"2026-12-20T13:00:00.000Z","updatedAt":"2026-12-20T13:30:00.000Z"}]` |
| `GET /documents/:id` | Read one document including markdown content | `GET /api/documents/675a00000000000000000001` with bearer token | `{"_id":"675a00000000000000000001","title":"Release notes","content":"# Release 1","projectId":"project-42","projectName":null,"authorId":"alhussien@example.com","version":2,"createdAt":"2026-12-20T13:00:00.000Z","updatedAt":"2026-12-20T13:30:00.000Z"}` |
| `POST /documents` | Create a document; author comes from the token email | `{"title":"Release notes","content":"# Release 1","projectId":"project-42"}` | `{"_id":"675a00000000000000000001","title":"Release notes","content":"# Release 1","projectId":"project-42","projectName":null,"authorId":"alhussien@example.com","version":1,"createdAt":"2026-12-20T13:00:00.000Z","updatedAt":"2026-12-20T13:00:00.000Z"}` |
| `PATCH /documents/:id` | Edit title and/or content; increments version | `{"content":"# Release 1.1"}` | `{"_id":"675a00000000000000000001","title":"Release notes","content":"# Release 1.1","projectId":"project-42","projectName":null,"authorId":"alhussien@example.com","version":2,"createdAt":"2026-12-20T13:00:00.000Z","updatedAt":"2026-12-20T13:30:00.000Z"}` |
| `DELETE /documents/:id` | Delete a document (author only) | `DELETE /api/documents/675a00000000000000000001` with bearer token | `{"deleted":true,"id":"675a00000000000000000001"}` |

### Activity Service

| Method and path | Purpose | Request example | Response example |
|---|---|---|---|
| `GET /activity/public/health` | Public health check | No body | `{"status":"ok","service":"activity"}` |
| `GET /activity/public/stats` | Public event counts for ISR | No body | `{"total":18,"byType":{"document.created":4,"task.updated":14},"generatedAt":"2026-12-20T14:00:00.000Z"}` |
| `GET /activity?since=<ISO date>` | Return up to 50 newer events, newest first; omit `since` for the latest events | `GET /api/activity?since=2026-12-20T13%3A00%3A00.000Z` with bearer token | `[{"_id":"675a00000000000000000002","type":"document.updated","actorId":"alhussien@example.com","summary":"Release notes was updated to version 2","link":"/documents/board","createdAt":"2026-12-20T13:30:00.000Z"}]` |
| `POST /activity` | Record a validated event | `{"type":"document.created","actorId":"alhussien@example.com","summary":"Release notes was created","link":"/documents/board"}` | `{"_id":"675a00000000000000000002","type":"document.created","actorId":"alhussien@example.com","summary":"Release notes was created","link":"/documents/board","createdAt":"2026-12-20T13:00:00.000Z"}` |
| `POST /activity/sync/tasks` | Import recent Tasks Service records (repeat imports are deduplicated) | Empty body, bearer token | `{"imported":3,"unavailable":false}` |

Invalid DTOs and malformed document IDs return a 400 response; missing records return 404; unauthenticated requests return 401; deleting another author's document returns 403. If Tasks is down, task sync logs the failure and responds with `{"imported":0,"unavailable":true}` rather than blocking the feed.

## 4. Database schemas

- **Database `documents`, collection `documents`:** `title` (required string, max 150), `content` (required markdown string), `projectId` and `projectName` (nullable strings), `authorId` (required token email), `version` (number starting at 1), `createdAt`, and `updatedAt` (Mongoose timestamps).
- **Database `activity`, collection `events`:** `type`, `actorId`, `summary`, optional `link`, optional unique/sparse `externalId`, and `createdAt`. Task imports use `task:<task-id>:<updatedAt>` as `externalId` so the same task revision is not imported twice.

## 5. Real-time feature: HTTP short polling

Short polling suits an activity feed: each request is stateless and returns immediately, and a five-second delay is acceptable. The Activity Service returns at most 50 events newer than the requested ISO date. The live page polls every five seconds, displays the last check time, and pauses its timer while the browser tab is hidden.

```mermaid
sequenceDiagram
  participant B as Browser
  participant G as API Gateway
  participant A as Activity Service
  participant D as Activity database
  participant T as Tasks Service
  B->>G: GET /api/activity (bearer token)
  G->>A: GET /activity
  A-->>T: Background GET /tasks (at most once per 30 s)
  A->>D: Query latest 50 events
  D-->>A: Events
  A-->>G: Return events without waiting for Tasks
  G-->>B: JSON feed
  loop Every 5 seconds while tab is visible
    B->>G: GET /api/activity?since=<newest>
    G->>A: Forward request and token
    A->>D: Query newer events
    A-->>B: New events
  end
```

To test it, log in, open `/documents/live`, and create or edit a document in another tab. The corresponding event should appear in the feed on the next poll (within five seconds). The Network panel shows a short `GET /api/activity?since=...` request every five seconds; hide the tab to confirm polling pauses.

## 6. Next.js pages

| Page | Rendering | Reason |
|---|---|---|
| `/documents` | SSG (`force-static`) | Static overview and links are prepared at build time. |
| `/documents/live` | CSR | Browser token is used for editing and five-second activity polling. |
| `/documents/board` | SSR (`force-dynamic`) | Fetches the private document list with the request's bearer-token cookie and `no-store`. |
| `/documents/stats` | ISR (`revalidate = 60`) | Public aggregate counts can be cached and refreshed once per minute. |

When either service is unavailable, the statistics page shows an unavailable message and the SSR board shows a login/retry hint instead of failing the site build.

## 7. NestJS building blocks

| Component | Documents | Activity |
|---|---|---|
| Module | `apps/documents/src/app.module.ts` | `apps/activity/src/app.module.ts` |
| Controller | `apps/documents/src/documents.controller.ts` | `apps/activity/src/activity.controller.ts` |
| Service | `apps/documents/src/documents.service.ts` | `apps/activity/src/activity.service.ts` |
| Schema | `apps/documents/src/document.schema.ts` | `apps/activity/src/activity.schema.ts` |
| DTO and validation | `apps/documents/src/dto.ts` | `apps/activity/src/dto.ts` |
| JWT guard and public decorator | `apps/documents/src/jwt-auth.guard.ts`, `public.decorator.ts` | `apps/activity/src/jwt-auth.guard.ts`, `public.decorator.ts` |
| Custom pipe | `apps/documents/src/parse-object-id.pipe.ts` | `apps/activity/src/parse-since.pipe.ts` |
| Custom interceptor | `apps/documents/src/request-log.interceptor.ts` | `apps/activity/src/request-log.interceptor.ts` |

Both `main.ts` files configure CORS, the service prefix and global DTO `ValidationPipe` (`whitelist` and `transform`).

## 8. Teammate integration

Activity integrates directly with MinaAtef13's Tasks Service at `TASKS_URL` (local default `http://localhost:3002`), not through the gateway. `POST /activity/sync/tasks`, and a background sync at most once every 30 seconds when the feed is requested, call `GET {TASKS_URL}/tasks`. Each request forwards the caller's `Authorization` header, adds `X-Caller-Service: activity`, and has a three-second timeout. Tasks become `task.created` or `task.updated` events with the task owner, `"<title> is now <status>"`, link `/tasks/live`, and a revision-specific `externalId`.

If Tasks is unavailable or responds with an error, Activity logs the failure, marks an explicit sync response as unavailable, and still returns the feed without waiting. Documents records its create/edit/delete event by calling `POST {ACTIVITY_URL}/activity` directly, forwarding the caller token, sending `X-Caller-Service: documents`, and timing out after three seconds. If Activity is unavailable, Documents logs the failure and the document operation still completes.

## 9. Deployment

The production frontend is hosted on Vercel at [https://service-hub-cs425-one.vercel.app](https://service-hub-cs425-one.vercel.app). The intended public health URLs for the Vercel-hosted services are:

- Documents: `https://service-hub-cs425-one.vercel.app/api/documents/public/health`
- Activity: `https://service-hub-cs425-one.vercel.app/api/activity/public/health`

These are gateway URLs; verify each returns `{"status":"ok","service":"..."}` after the Vercel deployment. This code change does not itself configure Vercel secrets or prove the new routes are deployed.

The service settings use variable **names only**: `DOCUMENTS_PORT`, `DOCUMENTS_DATABASE_URL`, `DOCUMENTS_URL`, `ACTIVITY_PORT`, `ACTIVITY_DATABASE_URL`, `ACTIVITY_URL`, `JWT_SECRET`, and `TASKS_URL`. Optional project validation is not enabled, so this implementation does not read `PROJECTS_URL`. The MongoDB database names are `documents` and `activity`.

## 10. Run and test locally

1. Copy `.env.example` to `.env` and set `JWT_SECRET`; configure separate MongoDB URLs whose database names are `documents` and `activity`.
2. Start local MongoDB with `docker compose up -d` if you are not using Atlas.
3. From the repository root, run `npm install`. Make sure the Next.js dev process receives `NEXT_PUBLIC_GATEWAY_URL=http://localhost:3000/api` (on Windows PowerShell, set `$env:NEXT_PUBLIC_GATEWAY_URL="http://localhost:3000/api"` in that terminal), then run `npm run dev`.
4. Open `http://localhost:3004`, log in (demo password: `password`), and open `/documents`.
5. Test the public health URLs at `http://localhost:3000/api/documents/public/health` and `http://localhost:3000/api/activity/public/health`; use the UI or a bearer token to test protected routes.
6. Run `npm run build -w @service-hub/documents -w @service-hub/activity`, `npm run build -w @service-hub/web`, and `npm test -w @service-hub/web`.

Screenshots are stored under [`docs/screenshots/AlhussienA/`](./screenshots/AlhussienA/):

| Evidence | Screenshot |
|---|---|
| SSG overview | [`documents-overview.png`](./screenshots/AlhussienA/documents-overview.png) |
| CSR live page and first window showing document/task events | [`documents-live.png`](./screenshots/AlhussienA/documents-live.png) |
| Second window showing the same live feed after an edit | [`documents-live-window-2.png`](./screenshots/AlhussienA/documents-live-window-2.png) |
| SSR document board | [`documents-board.png`](./screenshots/AlhussienA/documents-board.png) |
| ISR statistics | [`documents-stats.png`](./screenshots/AlhussienA/documents-stats.png) |
| Tasks imported into the Activity feed | [`activity-integration.png`](./screenshots/AlhussienA/activity-integration.png) |
