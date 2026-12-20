# Team plan: ownership, ports, contracts

## Ownership

| Path | Owner |
|---|---|
| `apps/web` (shell: layout, `lib/`, `login/`, home page, styles), `apps/gateway`, `apps/auth`, root config | MinaAtef13 (shared components) |
| `apps/tasks`, `apps/notifications`, `apps/web/app/tasks/` | MinaAtef13 |
| `apps/projects`, `apps/comments`, `apps/web/app/projects/` | houssenii |
| `apps/chat`, `apps/presence`, `apps/web/app/chat/` | thelinkedlist111 |
| `apps/documents`, `apps/activity`, `apps/web/app/documents/` | AlhussienA |
| `apps/meetings`, `apps/webhooks`, `apps/web/app/meetings/` | AhmedTH250105 |
| `apps/polls`, `apps/votes`, `apps/web/app/polls/` | Youssefff25 |
| `apps/timelogs`, `apps/reports`, `apps/web/app/timelogs/` | Osama-khalil-240985 |
| `docs/<github-username>.md`, `docs/screenshots/<github-username>/` | that member |

Shared file that members only change through `npm install`: `package-lock.json`. `vercel.json` is maintained by the team lead: the main Vercel project is at the free plan's limit of 12 functions per deployment, so adding an entry breaks the deployment.

## Ports and environment variables

| Service | Port | Env vars |
|---|---|---|
| gateway | 3000 | `GATEWAY_PORT`, plus every `<NAME>_URL` |
| auth | 3001 | `AUTH_PORT`, `AUTH_DATABASE_URL`, `AUTH_URL` |
| tasks / notifications | 3002 / 3003 | `<NAME>_PORT`, `<NAME>_DATABASE_URL`, `<NAME>_URL` |
| projects / comments | 3011 / 3012 | same pattern |
| chat / presence | 3013 / 3014 | same pattern |
| documents / activity | 3015 / 3016 | same pattern |
| meetings / webhooks | 3017 / 3018 | same pattern |
| polls / votes | 3019 / 3020 | same pattern |
| timelogs / reports | 3021 / 3022 | same pattern |
| web | 3004 | `NEXT_PUBLIC_GATEWAY_URL`, `NEXT_PUBLIC_TASKS_SOCKET_URL`, `GATEWAY_INTERNAL_URL` (optional) |

All services share `JWT_SECRET`, which they use to verify tokens issued by the Auth Service.

## Conventions

- **Routing:** `/api/<name>/<rest>` at the gateway is forwarded to `<NAME>_URL/<name>/<rest>`. Every service sets `setGlobalPrefix('<name>')`.
- **Auth:** the gateway verifies the bearer token with the Auth Service. `/api/auth/*` and `/api/<name>/public/*` are open. SSE clients may pass `?access_token=`. Each service also runs its own JWT guard.
- **Streaming:** the gateway pipes responses, so SSE and long polling work through it. WebSocket clients connect to their service directly.
- **Hosting:** web, gateway, auth and most services run in the main Vercel project (`vercel.json`). polls, votes, timelogs and reports each have their own Vercel project (`service-hub-<name>`, root directory `apps/<name>`) because the free plan allows 12 functions per deployment. tasks runs on Render (`render.yaml`) because it holds WebSocket connections.
- **Health:** every service exposes `GET /<name>/public/health`.
- **Service-to-service calls** go directly to `<NAME>_URL`, forward the caller's `Authorization` header, send `X-Caller-Service: <name>`, use a 3 s timeout, and degrade gracefully when the other side is down.
- **Frontend:** each member owns `apps/web/app/<area>/` with `page.tsx` (SSG), `live/page.tsx` (CSR + real-time), `board/page.tsx` (SSR) and `stats/page.tsx` (ISR), using helpers from `apps/web/lib/api.ts`.

## Integration contracts

| Caller → callee | Contract |
|---|---|
| tasks (MinaAtef13) → projects (houssenii) | `GET /projects/:id` → `{ _id, name, ... }`, 404 if missing |
| chat (thelinkedlist111) → projects (houssenii) | same |
| documents (AlhussienA) → projects (houssenii), optional | same |
| meetings (AhmedTH250105) → projects (houssenii), optional | same |
| comments (houssenii) → notifications (MinaAtef13) | `POST /notifications { recipientId, message, source, link? }` |
| meetings (AhmedTH250105) → notifications (MinaAtef13) | same |
| polls (Youssefff25) → notifications (MinaAtef13) | same |
| activity (AlhussienA) → tasks (MinaAtef13) | `GET /tasks` → task list |
| timelogs (Osama-khalil-240985) → tasks (MinaAtef13) | `GET /tasks/:id` → task, 404 if missing |

## Git rules (everyone)

Stage only your own paths by name. Run `git pull origin main` (merge) before pushing. Resolve conflicts by understanding both sides: regenerate `package-lock.json` with `npm install`. Never force-push. When unsure, run `git merge --abort` and ask.
