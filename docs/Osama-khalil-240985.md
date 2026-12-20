# Osama Khalil — Time Tracking and Reports

## 1. Overview

The **timelogs** service starts and stops task timers, stores time entries in its own MongoDB database, and reports which users currently have active timers. The **reports** service reads timelog entries and creates saved summaries containing total hours and hours grouped by user and task.

## 2. Architecture diagram

```mermaid
flowchart LR
    Browser --> Web["Next.js /timelogs"]
    Web --> Gateway["API Gateway :3000"]
    Gateway --> Timelogs["Timelogs :3021"]
    Gateway --> Reports["Reports :3022"]
    Timelogs --> TimelogsDB[("MongoDB timelogs")]
    Reports --> ReportsDB[("MongoDB reports")]
    Timelogs -->|"GET /tasks/:id"| Tasks["Tasks Service :3002"]
    Reports -->|"GET /timelogs"| Timelogs
```

## 3. API endpoints

### Timelogs

| Method | Path | Purpose |
|---|---|---|
| GET | `/timelogs/public/health` | Health check |
| GET | `/timelogs/public/stats` | Totals for the ISR page |
| POST | `/timelogs/start` | Start a timer |
| POST | `/timelogs/stop` | Stop the user's running timer |
| GET | `/timelogs` | List entries for a user/date range |
| GET | `/timelogs/active` | Short-polled active timer board |

**Health**

Request: `GET /api/timelogs/public/health`

Response:
```json
{"status":"ok","service":"timelogs"}
```

**Stats**

Request: `GET /api/timelogs/public/stats`

Response:
```json
{"totalHours":1.25,"entries":4,"activeTimers":1,"generatedAt":"2026-12-20T19:57:17.652Z"}
```

**Start**

Request:
```json
{"taskId":"64c000000000000000000001","note":"API implementation"}
```

Response:
```json
{"_id":"64c000000000000000000010","userId":"student@example.com","taskId":"64c000000000000000000001","taskTitle":"Build gateway","startedAt":"2026-12-20T18:00:00.000Z","endedAt":null,"durationSeconds":null}
```

**Stop**

Request: `POST /api/timelogs/stop` with an empty JSON object.

Response:
```json
{"_id":"64c000000000000000000010","userId":"student@example.com","endedAt":"2026-12-20T19:00:00.000Z","durationSeconds":3600}
```

**Entries**

Request: `GET /api/timelogs?from=2026-12-14T00:00:00.000Z&to=2026-12-20T23:59:59.000Z`

Response:
```json
[{"_id":"64c000000000000000000010","userId":"student@example.com","taskId":"64c000000000000000000001","taskTitle":"Build gateway","startedAt":"2026-12-20T18:00:00.000Z","endedAt":"2026-12-20T19:00:00.000Z","durationSeconds":3600}]
```

Without `userId`, a normal browser or board request shows only the authenticated user's entries. Reports call `GET /timelogs?all=true&from=...&to=...` (or identify themselves with `X-Caller-Service: reports`) to include every user's entries in the date range.

**Active timers**

Request: `GET /api/timelogs/active`

Response:
```json
[{"userId":"student@example.com","taskId":"64c000000000000000000001","taskTitle":"Build gateway","startedAt":"2026-12-20T18:00:00.000Z","elapsedSeconds":300}]
```

### Reports

| Method | Path | Purpose |
|---|---|---|
| GET | `/reports/public/health` | Health check |
| GET | `/reports/public/latest` | Latest saved report for ISR |
| POST | `/reports/generate` | Generate and save a report |
| GET | `/reports` | List saved reports newest first |
| GET | `/reports/:id` | Get one report |

**Health**

Request: `GET /api/reports/public/health`

Response:
```json
{"status":"ok","service":"reports"}
```

**Latest**

Request: `GET /api/reports/public/latest`

Response:
```json
{"_id":"64c100000000000000000001","from":"2026-12-14T00:00:00.000Z","to":"2026-12-20T23:59:59.000Z","generatedBy":"student@example.com","totalHours":3.5,"byUser":[{"userId":"student@example.com","hours":3.5}],"byTask":[{"taskId":"64c000000000000000000001","taskTitle":"Build gateway","hours":3.5}],"createdAt":"2026-12-20T19:57:17.652Z"}
```

**Generate**

Request:
```json
{"from":"2026-12-14T00:00:00.000Z","to":"2026-12-20T23:59:59.000Z"}
```

Response:
```json
{"_id":"64c100000000000000000001","totalHours":3.5,"byUser":[{"userId":"student@example.com","hours":3.5}],"byTask":[{"taskId":"64c000000000000000000001","taskTitle":"Build gateway","hours":3.5}]}
```

**List**

Request: `GET /api/reports`

Response:
```json
[{"_id":"64c100000000000000000001","totalHours":3.5,"createdAt":"2026-12-20T19:57:17.652Z"}]
```

**Get one**

Request: `GET /api/reports/64c100000000000000000001`

Response:
```json
{"_id":"64c100000000000000000001","from":"2026-12-14T00:00:00.000Z","to":"2026-12-20T23:59:59.000Z","generatedBy":"student@example.com","totalHours":3.5,"byUser":[{"userId":"student@example.com","hours":3.5}],"byTask":[{"taskId":"64c000000000000000000001","taskTitle":"Build gateway","hours":3.5}],"createdAt":"2026-12-20T19:57:17.652Z"}
```

## 4. Database schemas

**Timelogs database: `timelogs`, collection `entries`**

- `userId`: string
- `taskId`: string
- `taskTitle`: string
- `note`: string or null
- `startedAt`: Date
- `endedAt`: Date or null
- `durationSeconds`: number or null
- `createdAt` and `updatedAt`
- Index: `{ userId: 1, endedAt: 1 }`

**Reports database: `reports`, collection `reports`**

- `from`: Date
- `to`: Date
- `generatedBy`: string
- `totalHours`: number
- `byUser`: array of `{ userId, hours }`
- `byTask`: array of `{ taskId, taskTitle, hours }`
- `createdAt`: Date

## 5. Real-time feature

The real-time feature uses **HTTP short polling**. Timers change on the scale of minutes, so a browser request every five seconds is reliable and inexpensive.

```mermaid
sequenceDiagram
    participant A as Browser A
    participant B as Browser B
    participant T as Timelogs Service
    A->>T: POST /timelogs/start
    T-->>A: Running timer
    loop Every 5 seconds
        B->>T: GET /timelogs/active
        T-->>B: Active timers
    end
    A->>T: POST /timelogs/stop
    T-->>A: Completed timer
    B->>T: GET /timelogs/active
    T-->>B: Timer removed
```

Test in two browser windows logged in as different emails. Start a timer in one window; it should appear in the other within five seconds. Stop it; it should disappear within five seconds.

## 6. Next.js pages

- `/timelogs`: **SSG** with `dynamic = 'force-static'`; the overview is stable and needs no live data.
- `/timelogs/live`: **CSR**; timer controls and the active board need browser state and short polling.
- `/timelogs/board`: **SSR** with `dynamic = 'force-dynamic'`; each request reads the current week and the logged-in user's entries.
- `/timelogs/stats`: **ISR** with `revalidate = 60`; public totals are meaningful for a cache but do not require live updates.

## 7. NestJS building blocks

- Controllers: `apps/timelogs/src/timelogs.controller.ts` and `apps/reports/src/reports.controller.ts`
- Services: `apps/timelogs/src/timelogs.service.ts` and `apps/reports/src/reports.service.ts`
- Modules: `apps/timelogs/src/app.module.ts` and `apps/reports/src/app.module.ts`
- DTOs: `apps/timelogs/src/dto.ts` and `apps/reports/src/dto.ts`
- Custom pipes: `parse-object-id.pipe.ts` in both services
- Interceptors: `request-log.interceptor.ts` in both services
- JWT guards: `jwt-auth.guard.ts` in both services
- Public-route decorator: `public.decorator.ts` in both services
- Schemas: `timelog.schema.ts` and `report.schema.ts`

The global `ValidationPipe` is enabled in both `main.ts` files.

## 8. Teammate integration

The timelogs service integrates with the Tasks Service owned by MinaAtef13. `POST /timelogs/start` calls `GET {TASKS_URL}/tasks/:taskId`, forwards `Authorization` and `X-Caller-Service: timelogs`, and uses a three-second timeout.

- HTTP 200: the task title is copied into the timelog entry.
- HTTP 400 or 404: the endpoint returns `400 Task does not exist`.
- Timeout or unreachable Tasks Service: the endpoint returns `503 Tasks Service unavailable`.

The reports service calls its own timelogs service at `{TIMELOGS_URL}/timelogs`, forwards the caller authorization and `X-Caller-Service: reports`, and uses the same three-second timeout. If timelogs is unreachable, reports returns `503 Timelogs Service unavailable`.

## 9. Deployment

The platform is Vercel. Timelogs and Reports are separate Vercel projects; the main frontend and gateway are also separate from the two services.

- Frontend: https://service-hub-cs425-one.vercel.app/timelogs
- Timelogs direct health URL: https://service-hub-timelogs.vercel.app/timelogs/public/health
- Reports direct health URL: https://service-hub-reports.vercel.app/reports/public/health
- Timelogs through the gateway: https://service-hub-cs425-one.vercel.app/api/timelogs/public/health
- Reports through the gateway: https://service-hub-cs425-one.vercel.app/api/reports/public/health

Environment variable names used by the services:

- `TIMELOGS_DATABASE_URL`
- `TIMELOGS_PORT`
- `TIMELOGS_URL`
- `REPORTS_DATABASE_URL`
- `REPORTS_PORT`
- `REPORTS_URL`
- `TASKS_URL`
- `JWT_SECRET`

Database names: `timelogs` and `reports`.

## 10. Run and test locally

1. Start MongoDB or set the two database URLs in the root `.env`.
2. Add:
   ```text
   TIMELOGS_PORT=3021
   TIMELOGS_DATABASE_URL=mongodb://localhost:27017/timelogs
   TIMELOGS_URL=http://localhost:3021
   REPORTS_PORT=3022
   REPORTS_DATABASE_URL=mongodb://localhost:27017/reports
   REPORTS_URL=http://localhost:3022
   TASKS_URL=http://localhost:3002
   ```
3. Install dependencies: `npm install`
4. Start core and owned services: `npm run dev`
5. Open `http://localhost:3004/timelogs`
6. Build services: `npm run build -w @service-hub/timelogs -w @service-hub/reports`
7. Build web: `npm run build -w @service-hub/web`
8. Test rendering: `npm test -w @service-hub/web`

Screenshots are stored in `docs/screenshots/Osama-khalil-240985/`:

- [SSG overview](screenshots/Osama-khalil-240985/timelogs-overview-ssg.png)
- [CSR live timers](screenshots/Osama-khalil-240985/timelogs-live-csr.png)
- [SSR weekly board](screenshots/Osama-khalil-240985/timelogs-board-ssr.png)
- [ISR statistics](screenshots/Osama-khalil-240985/timelogs-stats-isr.png)
- [Working-now board in two browser windows](screenshots/Osama-khalil-240985/timelogs-live-two-windows.png)
- [Timer started on a real task](screenshots/Osama-khalil-240985/timelogs-real-task.png)
- [Unknown task rejected](screenshots/Osama-khalil-240985/timelogs-unknown-task-error.png)
