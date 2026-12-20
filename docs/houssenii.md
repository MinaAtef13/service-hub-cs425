# Houssenii: Projects and Comments

## 1. Overview

The **projects** service owns team project records: names, descriptions, owners, members, and status. The **comments** service owns comments attached to projects and provides an SSE stream so a project discussion updates live.

## 2. Architecture

```mermaid
flowchart LR
    Browser --> Web["Next.js web (3004)"]
    Web --> Gateway["API Gateway (3000)"]
    Gateway --> Projects["Projects service (3011)"]
    Gateway --> Comments["Comments service (3012)"]
    Projects --> ProjectsDB[("projects MongoDB")]
    Comments --> CommentsDB[("comments MongoDB")]
    Comments -->|"direct HTTP, bearer token"| Projects
    Comments -->|"POST notification"| Notifications["Notifications service (3003)"]
```

## 3. API endpoints

### Projects

| Method | Path | Purpose | Request example | Response example |
|---|---|---|---|---|
| GET | `/projects/public/health` | Health check | None | `{"status":"ok","service":"projects"}` |
| GET | `/projects/public/stats` | ISR counts | None | `{"total":2,"active":1,"archived":1,"generatedAt":"2026-12-20T12:00:00.000Z"}` |
| GET | `/projects?memberId=email@example.com` | List projects | Bearer token | `[{"_id":"...","name":"Portal","ownerId":"member@example.com","members":["member@example.com"],"status":"active"}]` |
| GET | `/projects/:id` | Get one project contract | Bearer token | `{"_id":"...","name":"Portal","description":"Website","ownerId":"owner@example.com","members":["owner@example.com"],"status":"active","createdAt":"2026-12-20T12:00:00.000Z"}` |
| POST | `/projects` | Create project | `{"name":"Portal","description":"Website","members":["member@example.com"]}` | `{"_id":"...","name":"Portal","ownerId":"owner@example.com","members":["owner@example.com","member@example.com"],"status":"active"}` |
| PATCH | `/projects/:id` | Update project | `{"status":"archived"}` | `{"_id":"...","name":"Portal","status":"archived"}` |
| POST | `/projects/:id/members` | Add a member | `{"email":"member@example.com"}` | `{"_id":"...","members":["owner@example.com","member@example.com"]}` |

### Comments

| Method | Path | Purpose | Request example | Response example |
|---|---|---|---|---|
| GET | `/comments/public/health` | Health check | None | `{"status":"ok","service":"comments"}` |
| GET | `/comments/public/stats` | ISR counts | None | `{"total":1,"projects":[{"projectId":"...","count":1}],"generatedAt":"2026-12-20T12:00:00.000Z"}` |
| GET | `/comments?projectId=:id` | List comments | Bearer token | `[{"_id":"...","projectId":"...","projectName":"Portal","authorId":"member@example.com","body":"Ready"}]` |
| POST | `/comments` | Create comment | `{"projectId":"...","body":"Ready"}` | `{"_id":"...","projectId":"...","projectName":"Portal","authorId":"member@example.com","body":"Ready"}` |
| DELETE | `/comments/:id` | Delete own comment | Bearer token | `{"deleted":true}` |
| GET | `/comments/stream?projectId=:id` | SSE stream | Token in header or `access_token` | `event: comment.created\ndata: {...}\n\n` |

## 4. Database schemas

**projects** collection:
- `name` required string
- `description` string
- `ownerId` string
- `members` array of email strings
- `status` `active` or `archived`
- `createdAt`, `updatedAt`

**comments** collection:
- `projectId` string
- `projectName` copied project name
- `authorId` string
- `body` string, maximum 1000 characters
- `createdAt`, `updatedAt`

## 5. Real-time feature

Comments use **Server-Sent Events (SSE)** because comment delivery is server-to-browser and SSE reconnects automatically over plain HTTP. A browser opens `EventSource` with an access-token query parameter. The comments service emits `comment.created`, and sends `ping` every 15 seconds. It also polls MongoDB every three seconds, de-duplicates IDs, and sends comments saved by another server copy. This makes the stream safer on serverless hosts.

```mermaid
sequenceDiagram
    participant A as Browser A
    participant C as Comments
    participant DB as Comments DB
    participant P as Projects
    participant N as Notifications
    participant B as Browser B
    A->>C: POST /comments
    C->>P: GET /projects/:id
    C->>DB: Insert comment
    C-->>B: SSE comment.created
    C->>N: POST notification (when applicable)
```

Test in two browser windows on `/projects/live`, logged in as two different users: create a project with the form (or select an existing one) in both, post a comment in one window, and confirm it appears in the other without a reload.

## 6. Next.js pages

| Page | Rendering | Reason |
|---|---|---|
| `/projects` | SSG | Stable service overview can be generated at build time. |
| `/projects/live` | CSR | EventSource, creating a project, and posting comments run in the browser with the token saved by `/login`. |
| `/projects/board` | SSR | The list needs the visitor's login (token cookie), and membership and status should be fresh on every request. |
| `/projects/stats` | ISR | Public counts change occasionally and can be revalidated every 60 seconds. |

The pages use the shared helpers in `apps/web/lib/api.ts`: `getToken()` in the browser, and `serverFetch()` for the board (with the token cookie) and the statistics (public endpoints only).

## 7. NestJS building blocks

- Controllers: `apps/projects/src/projects.controller.ts`, `apps/comments/src/comments.controller.ts`
- Services: `apps/projects/src/projects.service.ts`, `apps/comments/src/comments.service.ts`
- Modules: `apps/projects/src/app.module.ts`, `apps/comments/src/app.module.ts`
- DTOs: `apps/projects/src/dto.ts`, `apps/comments/src/dto.ts`
- Custom pipes: `parse-object-id.pipe.ts` in both services
- Custom interceptors: `request-timing.interceptor.ts` in both services
- JWT guards: `jwt-auth.guard.ts` in both services
- Public route metadata: `public.decorator.ts` in both services

## 8. Team integration

The comments service checks project ownership and name through the projects service, and sends notifications to the MinaAtef13 Notifications service. Each outgoing request forwards the caller authorization and `X-Caller-Service: comments`, with a three-second timeout. Missing notifications or an unavailable Notifications service only produce a warning; the saved comment is still returned.

## 9. Deployment

The platform is Vercel. Both services and the frontend are part of the main project:

- Pages: <https://service-hub-cs425-one.vercel.app/projects>
- Projects health: <https://service-hub-cs425-one.vercel.app/api/projects/public/health>
- Comments health: <https://service-hub-cs425-one.vercel.app/api/comments/public/health>

The service URLs are configured through the repository deployment. Environment variable names used by these services are:

- `PROJECTS_PORT`
- `PROJECTS_DATABASE_URL`
- `COMMENTS_PORT`
- `COMMENTS_DATABASE_URL`
- `JWT_SECRET`
- `PROJECTS_URL`
- `COMMENTS_URL`
- `NOTIFICATIONS_URL`

The MongoDB database names are `projects` and `comments`. Values and secrets are not recorded here.

## 10. Run and test locally

1. Configure the required environment variables in the repository root `.env`.
2. Run `npm install`.
3. Start the services with `npm run dev`.
4. Open `http://localhost:3004` and log in.
5. Open `/projects`, `/projects/live`, `/projects/board`, and `/projects/stats`.
6. Check health endpoints through `http://localhost:3000/api/projects/public/health` and `http://localhost:3000/api/comments/public/health`.
7. Build and test:
   - `npm run build -w @service-hub/projects -w @service-hub/comments`
   - `npm run build -w @service-hub/web`
   - `npm test -w @service-hub/web`

## 11. Screenshots

Taken on the production site with `node scripts/capture-projects-screenshots.mjs`.

![Projects and comments overview](screenshots/houssenii/projects-overview.png)

*`/projects` (SSG): the overview, built once at build time.*

![Live project comments](screenshots/houssenii/projects-live.png)

*`/projects/live` (CSR + SSE): after logging in, a member creates a project and comments on it.*

![Two windows receiving a comment over SSE](screenshots/houssenii/comments-live-two-windows.png)

*Real-time: two different users have the same project open. The comment posted in window 2 appears in window 1 over Server-Sent Events, without a reload.*

![Project board](screenshots/houssenii/projects-board.png)

*`/projects/board` (SSR): rendered for every request with the visitor's login.*

![Project statistics](screenshots/houssenii/projects-stats.png)

*`/projects/stats` (ISR): public counts, regenerated at most every 60 seconds.*

![Comment notification for the project owner](screenshots/houssenii/comment-notification.png)

*Integration: the comments service notified the project owner through the Notifications service; the notification appears on the owner's `/tasks/board`.*
