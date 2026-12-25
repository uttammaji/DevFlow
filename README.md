# DevFlow

DevFlow is a developer productivity and backend observability platform. The repository currently contains the initial Express/PostgreSQL/Redis foundation and the first backend authentication slice. Monitoring, workspaces, projects, ingestion, and the product frontend are not implemented yet.

## Current backend foundation

- Node.js 24 and Express 5 API.
- Neon PostgreSQL access through `pg` and versioned SQL migrations.
- Redis readiness check and local Redis Compose service.
- `/health` process liveness and `/ready` PostgreSQL/Redis readiness endpoints.
- Zod environment validation, Helmet, credentialed CORS, Pino logging, and centralized API errors.
- Registration, login, refresh rotation, logout, logout-all, and current-user endpoints.
- Short-lived bearer access tokens and HttpOnly refresh-token cookies backed by hashed PostgreSQL session records.

This is an incremental implementation; the remaining product stages must not be inferred from empty module directories.

## Local backend setup

Prerequisites: Node.js 24, npm, a Neon PostgreSQL database, and Docker Compose (or a hosted Redis instance).

From the repository root, install the backend dependencies, create the ignored local environment file from `backend/.env.example`, then edit it with your Neon connection URL and independently generated access/refresh secrets. Generate each secret with `openssl rand -base64 48`; never commit the resulting values.

Start the local Redis service from `backend/` with `docker compose up -d redis`. Apply SQL migrations explicitly from `backend/` with `npm run db:migrate`. This migration command is not run automatically by the API.

Start the API from `backend/` with `npm run dev`. The API listens on port 5000 by default; the frontend origin defaults to `http://localhost:5173`. Check liveness at `GET /health` and dependency readiness at `GET /ready`.

Run the backend unit tests from `backend/` with `npm test`. The current tests cover request validation and the shared API error type; they do not replace database-backed integration tests.

## Authentication API

All endpoints are under `/api/v1/auth`:

- `POST /register` — accepts `fullName`, `email`, and a password of at least 12 characters.
- `POST /login` — accepts `email` and `password`.
- `POST /refresh` — rotates the HttpOnly `devflow_refresh` cookie and returns a new access token.
- `POST /logout` — revokes the refresh session and clears its cookie.
- `POST /logout-all` — requires a bearer access token and revokes all sessions for that account.
- `GET /me` — requires a bearer access token and returns the current account profile.

The frontend must use credentialed requests for the refresh cookie and keep access tokens out of persistent browser storage. In production, set `JWT_REFRESH_SECRET` to a separate random value and configure `FRONTEND_URL` to the exact trusted origin. The local derived refresh key is only a development compatibility fallback.

## Migrations and data safety

Migration files are applied in lexical order and recorded in `schema_migrations` under a PostgreSQL advisory lock. Existing migration files must remain immutable after being applied; make future schema changes in new numbered SQL files. The migration command targets the configured `DATABASE_URL`, so verify the environment before running it.

## Current scope boundary

This increment does not yet include email verification or password recovery, workspace/team authorization, projects/API keys, monitoring workers, incidents, error and log ingestion, webhooks/replay, analytics, real-time events, or a functioning React application. These remain future stages and are not represented by mock responses.
