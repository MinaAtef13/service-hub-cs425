# ServiceHub - CS425 Service-Oriented System

ServiceHub is a team collaboration application built as a Next.js frontend, API Gateway, Authentication Service, Task Service, and Notification Service. It demonstrates independent NestJS microservices backed by separate MongoDB databases, a Socket.IO real-time task feed, and every required Next.js rendering mode.

## Quick start

1. Copy `.env.example` to `.env` and set `JWT_SECRET`.
2. Run `docker compose up -d` to start the three database instances.
3. Run `npm install` and then `npm run dev`.
4. Open `http://localhost:3004` for the web client; gateway API is `http://localhost:3000/api`.

See [docs/PROJECT_DOCUMENTATION.md](docs/PROJECT_DOCUMENTATION.md) for the complete implementation and verification guide.
