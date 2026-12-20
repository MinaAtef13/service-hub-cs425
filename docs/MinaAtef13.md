# MinaAtef13: Tasks & Notifications services

Team lead. Besides the two services below, I built the shared components (API Gateway, Authentication Service, Next.js shell). Those do not count as individual work, so they are described only where my services use them.

## 1. Overview

| Service | Port | Database | Purpose |
|---|---|---|---|
| **tasks** | 3002 | `tasks` | Owns work items (title, status, owner, optional project). Every create or update is broadcast live over WebSockets. Validates project links against the teammate Projects Service. |
| **notifications** | 3003 | `notifications` | The team inbox. Teammates' services (comments, meetings, polls) post notices here; users list them and mark them read. |

## 2. Architecture

```mermaid
flowchart LR
  B[Browser / Next.js web :3004] -->|/api/tasks, /api/notifications| G[API Gateway :3000]
  B <-->|Socket.IO WebSocket| T
  G -->|verify token| A[Auth :3001]
  G --> T[tasks :3002]
  G --> N[notifications :3003]
  T --> TDB[(MongoDB: tasks)]
  N --> NDB[(MongoDB: notifications)]
  T -->|GET /projects/:id| P[projects :3011<br/>houssenii]
  C[comments<br/>houssenii] -->|POST /notifications| N
  M[meetings<br/>AhmedTH250105] -->|POST /notifications| N
  PO[polls<br/>Youssefff25] -->|POST /notifications| N
  AC[activity<br/>AlhussienA] -->|GET /tasks| T
  TL[timelogs<br/>Osama-khalil-240985] -->|GET /tasks/:id| T
```

## 3. API endpoints

Through the gateway, prefix each path with `/api` (for example `GET /api/tasks`). Every route needs `Authorization: Bearer <token>` except those under `/public/`.

### tasks

| Method | Path | Purpose | Request → response example |
|---|---|---|---|
| GET | `/tasks/public/health` | Health check | → `{"status":"ok","service":"tasks"}` |
| GET | `/tasks/public/stats` | Counts per status (ISR page) | → `{"total":5,"byStatus":{"todo":4,"doing":0,"done":1},"generatedAt":"2026-12-19T21:06:19.283Z"}` |
| GET | `/tasks?projectId=&ownerId=` | List tasks, newest first | → `[{"_id":"6b26…775","title":"smoke test","status":"todo","ownerId":"a@b.co","projectId":null,"projectName":null,"createdAt":"…","updatedAt":"…"}]` |
| GET | `/tasks/:id` | One task (used by timelogs) | `/tasks/xyz` → `400 {"message":"\"xyz\" is not a valid id"}` |
| POST | `/tasks` | Create; emits `task.created` | `{"title":"Write docs","ownerId":"a@b.co","projectId":"<optional>"}` → the saved task (with `projectName` when the project exists) |
| PATCH | `/tasks/:id` | Change status; emits `task.updated` | `{"status":"done"}` → the updated task |

### notifications

| Method | Path | Purpose | Request → response example |
|---|---|---|---|
| GET | `/notifications/public/health` | Health check | → `{"status":"ok","service":"notifications"}` |
| GET | `/notifications/public/stats` | Totals, unread, per source | → `{"total":1,"unread":1,"bySource":{"tasks":1},"generatedAt":"…"}` |
| GET | `/notifications?recipientId=&unread=true` | List (max 100) | → `[{"_id":"6b26…be3","recipientId":"a@b.co","message":"hi","source":"tasks","link":null,"read":false,…}]` |
| POST | `/notifications` | Create (called by teammates' services) | `{"recipientId":"a@b.co","message":"hi","source":"tasks"}` + header `X-Caller-Service: tasks` → the saved notice |
| PATCH | `/notifications/:id/read` | Mark as read | → the notice with `"read":true` |

## 4. Database schemas

- **tasks** database, collection `tasks`: `title` (string, required, trimmed, max 120 via DTO), `status` (`todo` \| `doing` \| `done`, default `todo`), `ownerId` (string, required), `projectId` (string or null), `projectName` (string or null, copied from the Projects Service), `createdAt`, `updatedAt`.
- **notifications** database, collection `notifications`: `recipientId` (string, indexed), `message` (string, max 300), `source` (one of the team's service names, default `system`), `link` (string or null), `read` (boolean, default false), `createdAt`, `updatedAt`.

## 5. Real-time feature: WebSockets (Socket.IO)

- **Why:** a task board is collaborative. Several people move cards at the same time and expect to see each other's changes instantly. A persistent bidirectional connection delivers each change with no polling delay and no repeated requests.
- **Event flow:**
  ```mermaid
  sequenceDiagram
    participant A as Browser A (/tasks/live)
    participant G as Gateway
    participant T as tasks service
    participant B as Browser B (/tasks/live)
    A->>T: Socket.IO connect
    B->>T: Socket.IO connect
    A->>G: POST /api/tasks (Bearer token)
    G->>T: POST /tasks
    T->>T: save to MongoDB
    T-->>B: emit task.created
    T-->>A: emit task.created
    T-->>G: 201 task
  ```
  Status changes (`PATCH /tasks/:id`) emit `task.updated` the same way. Implementation: `apps/tasks/src/task.gateway.ts` (`@WebSocketGateway`), called from `tasks.controller.ts`. The client is `apps/web/app/tasks/live/page.tsx`.
- **How to test:** log in, open `/tasks/live` in two windows, and create a task or move one between columns in one window. The other window updates instantly, and the page shows "Socket: connected".

## 6. Next.js pages

| Page | Method | Reason |
|---|---|---|
| `/tasks` | SSG (`force-static`) | Service description never changes between deployments, so it is pre-rendered at build time. |
| `/tasks/live` | CSR (`'use client'`) | Needs the user's token from the browser, interactive forms, and a live WebSocket connection. |
| `/tasks/board` | SSR (`force-dynamic`) | Shows the user's tasks and notifications as they are now, rendered on the server per request with the token cookie. |
| `/tasks/stats` | ISR (`revalidate = 30`) | Statistics do not need to be real-time. Caching the page and regenerating it at most every 30 s keeps it fast and light on the services. |

## 7. NestJS building blocks

| Block | tasks | notifications |
|---|---|---|
| Controller | `apps/tasks/src/tasks.controller.ts` | `apps/notifications/src/notifications.controller.ts` |
| Service | `apps/tasks/src/tasks.service.ts`, `projects.client.ts` | `apps/notifications/src/notifications.service.ts` |
| Module | `apps/tasks/src/app.module.ts` | `apps/notifications/src/app.module.ts` |
| DTO | `apps/tasks/src/dto.ts` (`CreateTaskDto`, `UpdateTaskDto`) | `apps/notifications/src/dto.ts` (`CreateNotificationDto`, `ListNotificationsQuery`) |
| Pipes | global `ValidationPipe` (`main.ts`); custom `parse-object-id.pipe.ts` | global `ValidationPipe` (`main.ts`); custom `parse-object-id.pipe.ts` |
| Interceptor | `request-log.interceptor.ts` (method, URL, duration) | `caller-log.interceptor.ts` (logs which service called, via `X-Caller-Service`) |
| Guard | `jwt-auth.guard.ts` + `@Public()` in `public.decorator.ts` | `jwt-auth.guard.ts` + `@Public()` in `public.decorator.ts` |

## 8. Integration with teammates' services

- **tasks → Projects Service (houssenii).** When a task is created with a `projectId`, `ProjectsClient` (`apps/tasks/src/projects.client.ts`) calls `GET {PROJECTS_URL}/projects/:id`, forwarding the user's bearer token, with a 3 s timeout.
  - 200: the project name is stored on the task as `projectName`.
  - 404/400: the request is rejected with `400 Project <id> does not exist`.
  - Unreachable: the task is still saved with `projectName: null` and a warning is logged, so one service outage does not cascade. (Verified locally: with projects down, the task was saved and the log showed `Projects Service unreachable`.)
- **Teammates → notifications.** comments (houssenii), meetings (AhmedTH250105) and polls (Youssefff25) post to `POST /notifications` with `X-Caller-Service`, and the interceptor logs each caller.
- **Teammates → tasks.** activity (AlhussienA) reads `GET /tasks`, and timelogs (Osama-khalil-240985) reads `GET /tasks/:id`.

## 9. Deployment

- Platforms:
  - **Vercel** multi-service deployment (`vercel.json`) for notifications, plus the shared gateway, auth and web. The gateway is at `/api` and the web app at `/`.
  - **Render** (free web service, `render.yaml`) for tasks, because its Socket.IO server needs a long-running process. The gateway reaches it through `TASKS_URL`, and the browser opens the WebSocket to `NEXT_PUBLIC_TASKS_SOCKET_URL`.
  - Both redeploy automatically on every push to `main`.
- Frontend: https://service-hub-cs425-one.vercel.app
- tasks: https://service-hub-cs425.onrender.com/tasks/public/health (also through the gateway: https://service-hub-cs425-one.vercel.app/api/tasks/public/health)
- notifications: https://service-hub-cs425-one.vercel.app/api/notifications/public/health
- Environment variable names: `JWT_SECRET`, `TASKS_DATABASE_URL`, `NOTIFICATIONS_DATABASE_URL`, `TASKS_PORT`, `NOTIFICATIONS_PORT`, `PROJECTS_URL`, `TASKS_URL`, `NOTIFICATIONS_URL`, `NEXT_PUBLIC_TASKS_SOCKET_URL`.
- Render's free plan sleeps after 15 idle minutes, and the first request then takes about a minute. Open the site a minute before a demo.

## 10. Run and test locally

1. `cp .env.example .env`, set `JWT_SECRET`, then `docker compose up -d` (or set Atlas URLs).
2. `npm install`, then `npm run dev:core`.
3. Open http://localhost:3004/login, log in with any email and the password `password`.
4. Open `/tasks/live` in two windows, create tasks and move them, and watch both windows update.
5. `/tasks/board` (SSR) shows tasks and notifications, and `/tasks/stats` (ISR) shows the counts.
6. API check: `curl -X POST localhost:3000/api/auth/login -H 'content-type: application/json' -d '{"email":"a@b.co","password":"password"}'`, then call `/api/tasks` with the token.
7. `npm test -w @service-hub/web` checks the rendering modes, and `npm run build` builds everything.

### Screenshots

Taken from the production site with `node scripts/capture-tasks-screenshots.mjs`.

**Login (shared Auth Service):**
![Login page after a successful login](./screenshots/MinaAtef13/login.png)

**Real-time feature, WebSockets:** two users in two separate browser windows. The task created in window 1 appears in window 2 without a reload.
![Live task board in two windows](./screenshots/MinaAtef13/tasks-live-two-windows.png)

**Integration with the Projects Service:** a task for a project that does not exist is rejected with `400`.
![Project validation error on the live board](./screenshots/MinaAtef13/tasks-project-validation-error.png)

**`/tasks` (SSG):**
![Tasks and notifications overview](./screenshots/MinaAtef13/tasks-overview-ssg.png)

**`/tasks/board` (SSR):** rendered per request, with notifications sent by the meetings and polls services.
![Server-rendered board](./screenshots/MinaAtef13/tasks-board-ssr.png)

**`/tasks/stats` (ISR):**
![Statistics page](./screenshots/MinaAtef13/tasks-stats-isr.png)
