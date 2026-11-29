# SpeakEasy AI — Backend (Demo)

Lightweight FastAPI + Supabase PostgreSQL + LiveKit + Groq + Cartesia backend for **SpeakEasy AI**.

## 1. Prerequisites

- Python 3.13+ (or `uv`)
- A [Supabase](https://supabase.com/) project (PostgreSQL)
- A [LiveKit](https://livekit.io/) project (Cloud or self-hosted)
- A [Groq](https://console.groq.com/) API key
- A [Cartesia](https://cartesia.ai/) API key and voice ID

## 2. Python Environment & Installing Dependencies

```bash
cd backend
uv sync
```

## 3. Supabase PostgreSQL Setup

1. Create a new project in Supabase.
2. Go to **Project Settings → Database → Connection string**.
3. Copy the **Transaction pooler** URI (port `6543`, e.g. `postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres`).
   - `backend/core/database.py` automatically converts `postgresql://` to `postgresql+asyncpg://`, strips unsupported `libpq` query params, enables TLS for remote hosts, and sets `statement_cache_size=0` for port `6543`.

## 4. Environment Variables

Copy `.env.example` to `.env` and fill in your credentials:

```bash
cp .env.example .env
```

Required variables:

- `DATABASE_URL`
- `LIVEKIT_URL`
- `LIVEKIT_API_KEY`
- `LIVEKIT_API_SECRET`
- `GROQ_API_KEY`
- `CARTESIA_API_KEY`
- `CARTESIA_VOICE_ID`
- `CORS_ORIGINS` (comma-separated frontend origins, e.g. `http://localhost:3000,http://localhost:5173`)

## 5. Database Initialization

Tables (`conversations` and `messages`) are created automatically on FastAPI startup via `init_db()` (`Base.metadata.create_all`).

## 6. Starting FastAPI

```bash
cd backend
uv run uvicorn backend.main:app --reload --port 8000
```

Swagger UI is available at `http://localhost:8000/docs`.

## 7. Running the LiveKit Agent

In a separate terminal:

```bash
cd backend
uv run python -m backend.agent.agent dev
```

## 8. Running Tests

```bash
cd backend
uv run pytest -v
```

## 9. Example API Flow (Starting & Ending a Voice Conversation)

### Health Check

```bash
curl http://localhost:8000/health
# {"status":"ok","database":"connected"}
```

### 1. Create a Conversation

```bash
curl -X POST http://localhost:8000/api/conversations
```

Response (`201 Created`):

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "room_name": "speakeasy-a1b2c3d4e5f6",
  "status": "active",
  "summary": null,
  "created_at": "2026-11-29T04:00:00Z",
  "updated_at": "2026-11-29T04:00:00Z",
  "ended_at": null
}
```

### 2. Generate a LiveKit Token for the Frontend

```bash
curl -X POST "http://localhost:8000/api/conversations/550e8400-e29b-41d4-a716-446655440000/token?identity=student"
```

Response (`200 OK`):

```json
{
  "token": "<jwt>",
  "url": "wss://your-project.livekit.cloud",
  "room_name": "speakeasy-a1b2c3d4e5f6",
  "identity": "student",
  "conversation_id": "550e8400-e29b-41d4-a716-446655440000",
  "expires_in": 3600
}
```

Connect the frontend directly to `url` using `token` via the LiveKit client SDK. The token dispatches the `speakeasy` agent with `conversation_id` in job metadata.

### 3. Get Conversation Messages

```bash
curl http://localhost:8000/api/conversations/550e8400-e29b-41d4-a716-446655440000/messages
```

### 4. End the Conversation

```bash
curl -X POST http://localhost:8000/api/conversations/550e8400-e29b-41d4-a716-446655440000/end \
  -H "Content-Type: application/json" \
  -d '{"summary": "Practiced past tense."}'
```
