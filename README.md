# ServiceHub: CS425 Service-Oriented System

ServiceHub is a team collaboration system: a Next.js frontend, an API Gateway and an Authentication Service (shared), plus **14 NestJS microservices**. Each of the 7 team members owns two services, and each service has its own MongoDB database.

| Member | Services | Real-time feature | Frontend area | Documentation |
|---|---|---|---|---|
| MinaAtef13 (lead) | tasks, notifications | WebSockets: live task board | `/tasks` | [docs/MinaAtef13.md](docs/MinaAtef13.md) |
| houssenii | projects, comments | SSE: live comment stream | `/projects` | `docs/houssenii.md` |
| thelinkedlist111 | chat, presence | Long polling: chat messages | `/chat` | `docs/thelinkedlist111.md` |
| AlhussienA | documents, activity | Short polling: activity feed | `/documents` | `docs/AlhussienA.md` |
| AhmedTH250105 | meetings, webhooks | Webhooks: meeting events | `/meetings` | `docs/AhmedTH250105.md` |
| Youssefff25 | polls, votes | SSE: live poll results | `/polls` | `docs/Youssefff25.md` |
| Osama-khalil-240985 | timelogs, reports | Short polling: who is working now | `/timelogs` | `docs/Osama-khalil-240985.md` |

Ports, contracts and conventions: [docs/TEAM_PLAN.md](docs/TEAM_PLAN.md).

## Quick start

1. Copy `.env.example` to `.env` and set `JWT_SECRET` (and Atlas URLs if you use Atlas).
2. `docker compose up -d` starts one local MongoDB; every service uses its own database on it.
3. `npm install`
4. `npm run dev` starts every app in `apps/*`. `npm run dev:core` starts only auth, gateway, tasks, notifications and web.
5. Open http://localhost:3004 → **Login** (demo password `password`). The gateway lists all services at http://localhost:3000/api.

6. Optional: `npm run build`, then `npm run seed`, adds the sample catalogue, users, orders and news. It is safe to run again.

The shop, cart, payments (sandbox only), news, reviews and the administration are described in [docs/PLATFORM_API.md](docs/PLATFORM_API.md) and [docs/ServiceHub_Implementation_and_Testing_Report.md](docs/ServiceHub_Implementation_and_Testing_Report.md).

`npm run build` builds everything; `npm test` checks, among other things, that every member's frontend area uses SSG, CSR, SSR and ISR.

## Production

| What | URL |
|---|---|
| Frontend | https://service-hub-cs425-one.vercel.app |
| API Gateway | https://service-hub-cs425-one.vercel.app/api/health |
| A service's health | https://service-hub-cs425-one.vercel.app/api/<service>/public/health |
| Tasks (Render, WebSockets) | https://service-hub-cs425.onrender.com/tasks/public/health |

**shop and social** need their own Vercel projects (`service-hub-shop`, `service-hub-social`, root directories `apps/shop` and `apps/social`), like polls and votes. Set `JWT_SECRET`, `NOTIFICATIONS_URL` and `SHOP_DATABASE_URL` or `SOCIAL_DATABASE_URL` there, and `SHOP_URL` and `SOCIAL_URL` in the main project. For sample data, also set `SEED_DEMO=true` there, and `SEED_DEMO=true` with a private `SEED_PASSWORD` in the main project.

The frontend, gateway, auth and most services run in one Vercel project (`vercel.json`). polls, votes, timelogs and reports each have their own Vercel project (`https://service-hub-<service>.vercel.app`) because the free plan allows 12 functions per deployment; the gateway reaches them through `<NAME>_URL`. The tasks service runs on Render because of its WebSocket server. Every push to `main` redeploys what changed. Render's free plan sleeps after 15 idle minutes, so open the site a minute before a demo.
