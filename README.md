# SpeakEasy AI

An AI voice tutor for practicing spoken English. Each session is a real-time
voice conversation with a low-latency agent; transcripts and summaries are saved
so learners can review them later.

- **Frontend:** React 19 + Vite + Tailwind CSS, talking to LiveKit from the browser.
- **API:** FastAPI + async SQLAlchemy, issuing short-lived LiveKit join tokens.
- **Agent:** LiveKit Agents worker using Groq (LLM), Cartesia (STT + TTS), and
  Silero VAD running locally.
- **Database:** PostgreSQL (Supabase by default).

---

## Features

- Start a voice conversation in one click and choose a practice mode (casual,
  business, travel) in the UI.
- Real-time speech-to-text, LLM replies, and text-to-speech over LiveKit WebRTC.
- Interruption handling, local VAD, and preemptive generation for natural turns.
- Persistent conversation history, per-turn transcripts, and session summaries.
- Agent memory: recent turns plus an extractive summary of older turns.
- Hardened, environment-driven API configuration and a production Docker image.

## Architecture

```
Browser (Vercel)
  │  HTTPS: create conversation, fetch history, mint LiveKit token
  ▼
FastAPI API (Render)
  │  ── PostgreSQL (Supabase): conversations + messages
  │  ── LiveKit AccessToken (never exposes the API secret)
  ▼
LiveKit Cloud room ◀──── LiveKit agent worker (Render)
                            Groq LLM · Cartesia STT/TTS · Silero VAD
                            writes finalized transcript lines to PostgreSQL
```

The API secret never reaches the browser. The browser receives a scoped,
one-hour LiveKit token for a single room, and the token dispatches the agent
with the conversation ID as job metadata.

## Repository layout

```
backend/                 FastAPI API + LiveKit agent worker (Python 3.13, uv)
  src/backend/
    agent/               LiveKit agent entrypoint, prompts
    core/                Settings, database, HTTP security middleware
    models/ schemas/     SQLAlchemy models and Pydantic contracts
    routes/              Conversations, tokens, messages
    services/            Business logic, LiveKit tokens, agent memory
  tests/                 API + memory tests (SQLite in-memory)
  Dockerfile             Shared API/worker image
frontend/                React + Vite single-page app
render.yaml              Render blueprint for API + agent worker
.github/workflows/ci.yml Backend tests + frontend build
```

## Local development

### Prerequisites

- Python 3.13 and [uv](https://docs.astral.sh/uv/)
- Node.js 22+ and npm
- PostgreSQL (or a Supabase project)
- LiveKit project, Groq API key, Cartesia API key + voice ID

### 1. Backend

```bash
cd backend
cp .env.example .env        # fill in credentials
uv sync
uv run uvicorn backend.main:app --reload --port 8000
```

Interactive API docs: <http://localhost:8000/docs> (development only).
Health check: <http://localhost:8000/health>.

### 2. LiveKit agent

In a second terminal:

```bash
cd backend
uv run python -m backend.agent.agent dev
```

### 3. Frontend

```bash
cd frontend
cp .env.example .env
npm ci
npm run dev
```

Open <http://localhost:5173>. The app needs microphone permission to start a
session.

## Environment variables

### Backend (`backend/.env`)

| Variable | Required | Purpose |
| --- | --- | --- |
| `APP_ENV` | no | `development` (default) or `production`. |
| `DATABASE_URL` | yes | PostgreSQL URL. Supabase pooler URLs are normalized for asyncpg. |
| `DB_SSL_VERIFY` | no | Verify the remote database certificate. Default `false` (TLS encrypted, unverified) for Supabase pooler compatibility. |
| `LIVEKIT_URL` | yes | LiveKit WebSocket URL (`wss://...`). |
| `LIVEKIT_API_KEY` | yes | LiveKit API key. |
| `LIVEKIT_API_SECRET` | yes | LiveKit API secret (32+ chars in production). |
| `LIVEKIT_AGENT_NAME` | no | Agent dispatch name, default `speakeasy`. |
| `GROQ_API_KEY` | yes | Groq LLM key. |
| `GROQ_LLM_MODEL` | no | Groq model, default `openai/gpt-oss-20b`. |
| `CARTESIA_API_KEY` | yes | Cartesia key for STT and TTS. |
| `CARTESIA_VOICE_ID` | yes | Cartesia voice ID. |
| `CARTESIA_MODEL` | no | TTS model, default `sonic-3`. |
| `CORS_ORIGINS` | yes in prod | Comma-separated exact frontend origins. |
| `ALLOWED_HOSTS` | yes in prod | Comma-separated API hostnames (TrustedHost). |
| `RATE_LIMIT_PER_MINUTE` | no | Per-IP request limit, default `60`. |
| `MAX_REQUEST_BODY_BYTES` | no | Request body cap, default `1_000_000`. |
| `ENABLE_DOCS` | no | Serve OpenAPI docs; forced off in production. |
| `TRUST_PROXY_HEADERS` | no | Trust `X-Forwarded-For` (only behind a trusted proxy). |
| `USER_TIMEZONE`, `VAD_MIN_SILENCE`, `MEMORY_MAX_MESSAGES` | no | Agent tuning. |

### Frontend (`frontend/.env`)

`VITE_API_URL` — base URL of the deployed API, no trailing slash. This value is
public by design; never put secrets in a `VITE_*` variable.

## API

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` | Liveness + database status. |
| `POST` | `/api/conversations` | Create a conversation and room. |
| `GET` | `/api/conversations` | List conversations (`limit`, `offset`). |
| `GET` | `/api/conversations/{id}` | Get one conversation. |
| `POST` | `/api/conversations/{id}/token?identity=student` | Mint a scoped LiveKit token and dispatch the agent. |
| `POST` | `/api/conversations/{id}/end` | Mark complete, optionally store a summary. |
| `DELETE` | `/api/conversations/{id}` | Delete a conversation and its messages. |
| `GET` | `/api/conversations/{id}/messages` | Full transcript in sequence order. |
| `GET` | `/api/conversations/{id}/messages/recent?limit=20` | Most recent messages. |

## Security

Implemented in this repository:

- All provider keys stay server-side; the browser only ever receives a
  short-lived, room-scoped LiveKit token.
- Explicit CORS allowlist, credential-free requests, and an origin check when
  minting LiveKit tokens.
- `TrustedHostMiddleware` host allowlisting.
- Per-IP sliding-window rate limiting, request body size caps, and `429`/`413`
  responses.
- Hardened response headers: CSP, HSTS in production, `nosniff`,
  `X-Frame-Options: DENY`, referrer and permissions policies, `no-store`.
- OpenAPI docs and schema are disabled automatically in production, and
  production settings reject wildcard/localhost CORS origins and short LiveKit
  secrets.
- Input validation on room names, identities, summaries, and message sizes;
  SQL access is parameterized through SQLAlchemy.
- Generic 500 responses — no stack traces, SQL, or provider errors leak.
- Secrets are loaded from environment variables; `.env` files are gitignored
  and excluded from the Docker build context.
- Database TLS is always enabled for remote PostgreSQL hosts, and prepared
  statements are disabled for transaction-pooler connections (port `6543`).
  Set `DB_SSL_VERIFY=true` when your provider's certificate chain validates.
- Non-root user in the production container.

**Important limitation:** SpeakEasy AI is a single-tenant demo and has no user
accounts. Anyone with the frontend URL can create a conversation and see the
history. Before handling real personal data, add authentication and scope
conversations to users (for example Supabase Auth + row-level ownership checks).

## Deployment

### 1. Database — Supabase

Create a project and copy the **Transaction pooler** connection string
(port `6543`). Tables are created automatically on API startup. Use a dedicated
database user and keep the password only in the host's secret store.

### 2. API and agent — Render

The included `render.yaml` defines:

- `speakeasy-api` — Docker web service with `/health` health check.
- `speakeasy-agent` — the same image running the LiveKit agent worker.

Steps:

1. Push this repository to GitHub (already configured as `origin`).
2. In Render, choose **New → Blueprint** and select the repository.
3. Fill every `sync: false` secret.
4. Set `CORS_ORIGINS` to your Vercel URL (e.g. `https://speakeasy.vercel.app`)
   and `ALLOWED_HOSTS` to your Render hostname (e.g.
   `speakeasy-api.onrender.com`).
5. Deploy and confirm `https://<api-host>/health` returns
   `{"status":"ok","database":"connected"}`.

Render terminates TLS and forwards client IPs; `TRUST_PROXY_HEADERS=true` and
`FORWARDED_ALLOW_IPS=*` are set for that environment. Do not enable either when
the API is exposed directly to the internet, because clients could spoof their
address and bypass rate limiting.

To run the API image locally:

```bash
docker build -t speakeasy-api ./backend
docker run --rm -p 8000:8000 --env-file backend/.env speakeasy-api
```

### 3. Frontend — Vercel

1. Import the repository in Vercel and set **Root Directory** to `frontend`.
2. Add `VITE_API_URL=https://<api-host>` as a Production environment variable.
3. Deploy. `frontend/vercel.json` configures the SPA rewrite, long-lived asset
   caching, and security headers (including microphone permission for the app
   and a CSP that allows LiveKit WebSockets).
4. Add the resulting Vercel domain to the backend's `CORS_ORIGINS`.

`VITE_API_URL` is baked in at build time, so redeploy the frontend after
changing it.

### Post-deployment checklist

- [ ] `/health` is green and `/docs` returns 404 in production.
- [ ] A conversation starts, the agent joins, and audio flows both ways.
- [ ] The transcript appears after ending the session.
- [ ] Requests from an unlisted origin are rejected by CORS.
- [ ] Secrets are absent from the repository, built frontend, and container
      history (`git grep`, browser bundle inspection).
- [ ] Rate limiting and request size limits return `429` / `413` under load.

## Testing

```bash
cd backend
uv run pytest -v

cd ../frontend
npm run build
```

CI runs the backend suite and a production frontend build on every push and pull
request.
