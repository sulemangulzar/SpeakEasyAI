# SpeakEasy AI — Backend

FastAPI API + LiveKit agent worker for SpeakEasy AI. For the full project
overview, architecture, and deployment walkthrough, see the
[root README](../README.md).

## Prerequisites

- Python 3.13+ and [uv](https://docs.astral.sh/uv/)
- [Supabase](https://supabase.com/) PostgreSQL (or any PostgreSQL 14+)
- [LiveKit](https://livekit.io/) project (Cloud or self-hosted)
- [Groq](https://console.groq.com/) API key
- [Cartesia](https://cartesia.ai/) API key and voice ID

## Setup

```bash
cd backend
cp .env.example .env   # fill in all required values
uv sync
uv run uvicorn backend.main:app --reload --port 8000
```

Run the agent worker in a second terminal:

```bash
uv run python -m backend.agent.agent dev
```

Run tests:

```bash
uv run pytest -v
```

## Environment

See `.env.example` and the variable table in the [root README](../README.md).
Minimum required values: `DATABASE_URL`, `LIVEKIT_URL`, `LIVEKIT_API_KEY`,
`LIVEKIT_API_SECRET`, `GROQ_API_KEY`, `CARTESIA_API_KEY`, `CARTESIA_VOICE_ID`.
Set `CORS_ORIGINS` to your frontend origin(s); production mode additionally
requires explicit CORS and `ALLOWED_HOSTS` values and a LiveKit secret of at
least 32 characters.

## Database

Tables (`conversations`, `messages`) are created on API startup. Supabase
pooler URLs are normalized automatically:

- `postgresql://` → `postgresql+asyncpg://`
- remote hosts get TLS (`DB_SSL_VERIFY=true` enforces certificate verification;
  the default `false` keeps encryption but tolerates Supabase's pooler chain)
- transaction pooler (port `6543`) disables prepared statements
- unsupported libpq-only query parameters are stripped

## API

Swagger UI is at `/docs` in development and disabled in production. Endpoints
are documented in the root README. `GET /health` reports API and database
status for hosting health checks.

## Production

The included `Dockerfile` runs as a non-root user and is used for both the API
and the agent worker. `../render.yaml` deploys both services; the React
frontend is deployed separately to Vercel. Set `APP_ENV=production` in hosted
environments.

## Security notes

The API applies CORS allowlisting, trusted-host validation, rate limiting,
request-size limits, hardened security headers, and generic error responses.
Secrets are server-side only: the browser receives a one-hour, room-scoped
LiveKit token. There is no user authentication yet, so treat this as a demo
until conversations are scoped to authenticated users.
