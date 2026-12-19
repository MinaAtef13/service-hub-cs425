# ServiceHub Individual Project Documentation

## 1. Overview

ServiceHub is a collaboration system. `tasks` owns work items and broadcasts changes; `notifications` owns member notices and consumes a teammate-service health contract. Each is an independent NestJS service and owns a separate MongoDB database. Shared components are the Next.js frontend, API Gateway, and Authentication Service.

## 2. Architecture

```text
Next.js web (3004) -> API Gateway (3000) -> Auth (3001) -> auth MongoDB
                                  |-> Tasks (3002) -> tasks MongoDB -> Socket.IO clients
                                  |-> Notifications (3003) -> notifications MongoDB
                                                       |-> teammate service /health
```

## 3. API endpoints

| Service | Method | Path | Purpose | Example request / response |
|---|---|---|---|---|
| Auth | POST | `/auth/login` | Obtain a bearer token | `{email,password}` -> `{accessToken,user}` |
| Tasks | GET | `/tasks` | List tasks | `[]` or task documents |
| Tasks | POST | `/tasks` | Create task; emits `task.created` | `{title,ownerId}` -> task |
| Tasks | PATCH | `/tasks/:id` | Change status; emits `task.updated` | `{status:"done"}` -> task |
| Notifications | GET | `/notifications` | List notifications | notification documents |
| Notifications | POST | `/notifications` | Create a notice | `{recipientId,message}` -> notice |
| Notifications | GET | `/notifications/teammate-health` | Call teammate health endpoint | `{integrated:true,data}` |

## 4. Database schemas

`auth` is reserved for credentials/users. `tasks` collection: `title`, `status` (`todo`, `doing`, `done`), `ownerId`, timestamps. `notifications` collection: `recipientId`, `message`, `read`, timestamps. They run against independent connection strings, not merely separate collections.

## 5. Real-time feature

The real-time feature uses **WebSockets** (Socket.IO) because the UI needs immediate, bidirectional-friendly task updates without polling. On create/update, `TasksController` saves the record then `TaskGateway` emits `task.created` or `task.updated`; the CSR page subscribes and updates its state. Test it by opening two browser tabs, logging in, loading tasks in both, then creating/updating a task in one tab and observing the other tab update.

## 6. Next.js rendering methods

| Page | Method | Reason |
|---|---|---|
| `/` | SSG | Stable project overview is prebuilt |
| `/csr` | CSR | Interactive authenticated real-time task dashboard |
| `/ssr` | SSR | Fresh server status timestamp per request |
| `/isr` | ISR | Updates page regenerates every 60 seconds |

## 7. NestJS building blocks

| Building block | Location |
|---|---|
| Controller | `apps/tasks/src/tasks.controller.ts` |
| Service | `apps/tasks/src/tasks.service.ts` |
| Module | `apps/tasks/src/app.module.ts` |
| DTO | `apps/tasks/src/dto.ts` |
| Pipes | global `ValidationPipe` in each service `main.ts` |
| Interceptor | `apps/tasks/src/request-log.interceptor.ts` |
| Guard | `apps/gateway/src/auth.guard.ts` |

## 8. Teammate integration

Set `TEAMMATE_SERVICE_URL` to a teammate-owned service URL that implements `GET /health`. The Notification Service calls it through `HttpService`, reporting availability at `/notifications/teammate-health`. The API Gateway proxies this as `GET /api/notifications/teammate-health`. Before submission, replace the placeholder URL with the real teammate URL and record its exact contract and test evidence.

## 9. Deployment

Each app has a Dockerfile and is designed for independent deployment (for example, Render/Railway for Nest services, Vercel for the Next.js app, MongoDB Atlas for databases). Configure only these names: `JWT_SECRET`, `AUTH_DATABASE_URL`, `TASKS_DATABASE_URL`, `NOTIFICATIONS_DATABASE_URL`, `AUTH_URL`, `TASKS_URL`, `NOTIFICATIONS_URL`, `TEAMMATE_SERVICE_URL`, `NEXT_PUBLIC_GATEWAY_URL`, and ports. No secret values belong in documentation. Record all public URLs after deployment.

## 10. Local execution and test checklist

1. Copy `.env.example` to `.env`, set a secure `JWT_SECRET`, and run `docker compose up -d`.
2. Run `npm install`, then `npm run dev`.
3. POST to `/api/auth/login` using password `password` for local demo, copy `accessToken`, and use it on `/csr`.
4. Run `npm test` and `npm run build`.
5. Capture screenshots of login, live updates in two tabs, all rendering pages, and successful teammate integration after its URL is configured.

## Requirements traceability matrix

| ID | Requirement | Source | Implementation / Verification | Status |
|---|---|---|---|---|
| FR-01 | Shared Next, Gateway, Auth | Description §1 | `apps/web`, `apps/gateway`, `apps/auth` | Implemented |
| FR-02 | Two NestJS services, separate MongoDBs | Description §2 | `tasks`, `notifications`, compose URLs | Implemented |
| FR-03 | Unique real-time method | Description §2 | Task Socket.IO gateway, client listener | Implemented |
| FR-04 | CSR, SSR, SSG, ISR | Description §2 | Four web routes above | Implemented |
| FR-05 | Nest building blocks | Description §2 | Section 7 locations | Implemented |
| FR-06 | Teammate integration | Description §2 | Configurable health integration | Needs teammate URL |
| FR-07 | Detailed documentation | Description §4 | This document | Implemented, screenshots pending runtime |
| FR-08 | Online deployment | Description §3 | Dockerfiles / deployment plan | Needs hosting access |
| CR-01..06 | Weighted grading items | Rubric | Mapped to FR-02..08 | Pending final audit |
