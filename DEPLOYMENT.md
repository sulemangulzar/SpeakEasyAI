# SpeakEasy AI - Deployment Guide & Environment Variables

This guide walks you through deploying the **LiveKit Voice Agent** for free so that it runs 24/7 without shutting down, along with the complete breakdown of which environment variables belong on **Vercel**, **Render**, and your **Agent host**.

---

## 1. The Best Free Option: LiveKit Cloud Agent Hosting ⭐⭐⭐⭐⭐

**LiveKit Cloud** provides a permanent free **Build tier** ($0/month, no credit card required) that includes:
- **1 Free Agent Deployment slot** running on LiveKit's global infrastructure.
- **1,000 free session minutes** every month.
- **5 concurrent agent sessions**.
- **Always-on listening**: The agent is hosted directly next to the LiveKit WebRTC edge, so there are no cold starts, no sleep timeouts (unlike Render free tier), and ultra-low latency.

### Deployment Method A: Using the LiveKit CLI (`lk`) (Recommended - Fastest)

1. **Install LiveKit CLI** (if not already installed):
   - **macOS**: `brew install livekit-cli`
   - **Linux**: `curl -sSL https://get.livekit.io/cli | bash`
   - **Windows (PowerShell)**: `winget install LiveKit.LiveKitCLI`

2. **Authenticate with your LiveKit Cloud account**:
   ```bash
   lk cloud auth
   ```
   This opens your browser to log in and select your LiveKit project.

3. **Deploy from the `backend/` folder**:
   ```bash
   cd backend
   lk agent create --secrets-file .env.agent.example
   ```
   *(Replace with your actual keys or pass secrets interactively)*:
   ```bash
   lk agent create \
     --secrets GROQ_API_KEY="your_groq_api_key" \
     --secrets CARTESIA_API_KEY="your_cartesia_api_key" \
     --secrets CARTESIA_VOICE_ID="your_cartesia_voice_id" \
     --secrets DATABASE_URL="postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres" \
     --secrets DB_SSL_VERIFY="false" \
     --secrets APP_ENV="production"
   ```

4. **Verify Deployment & View Live Logs**:
   ```bash
   lk agent status
   lk agent logs
   ```

Whenever you push code updates in the future, simply run:
```bash
lk agent deploy
```

---

### Deployment Method B: LiveKit Cloud Dashboard (GitHub Integration)

1. Open the [LiveKit Cloud Console](https://cloud.livekit.io/).
2. Navigate to **Agents** / **Deployments** in the sidebar.
3. Click **Create Deployment** and connect your GitHub repository (`SpeakEasy AI`).
4. Set the build context:
   - **Root directory**: `backend`
   - **Dockerfile**: `Dockerfile.agent` (or `Dockerfile`)
5. Add your Environment Secrets (see table below).
6. Click **Deploy**. LiveKit Cloud will build the container and keep the agent running 24/7.

---

## 2. Alternative Free Option: Koyeb (24/7 Free Container) ⭐⭐⭐⭐

If you want a standalone container host outside of LiveKit Cloud:
- **Koyeb** provides 1 free Eco-Nano service (512 MB RAM, 0.1 vCPU).
- Unlike Render's free tier, Koyeb Eco services **do not sleep after 15 minutes of inactivity**—they run continuously.

### Steps to Deploy on Koyeb:
1. Sign up for a free account at [koyeb.com](https://www.koyeb.com/).
2. Click **Create Service** -> Choose **GitHub**.
3. Select your repository.
4. Set:
   - **Work directory**: `backend`
   - **Build Type**: `Dockerfile`
   - **Dockerfile path**: `backend/Dockerfile.agent`
5. Add the Agent environment variables (listed in Section 3).
6. Deploy!

---

## 3. Environment Variables: What Goes Where

Here is the exact reference of which variables to put in **Vercel (Frontend)**, **Render (Backend API)**, and **LiveKit Cloud / Agent Host (Agent Worker)**.

```
┌─────────────────────────────────┐
│       1. Vercel (Frontend)      │  -> VITE_API_URL
└────────────────┬────────────────┘
                 │
                 ▼
┌─────────────────────────────────┐
│     2. Render (Backend API)     │  -> DATABASE_URL, LIVEKIT_*, CORS_ORIGINS, etc.
└────────────────┬────────────────┘
                 │
                 ▼
┌─────────────────────────────────┐
│  3. LiveKit Cloud / Agent Host  │  -> GROQ_API_KEY, CARTESIA_*, DATABASE_URL, LIVEKIT_*
└─────────────────────────────────┘
```

---

### Part 1: Vercel (Frontend Environment Variables)

In your **Vercel Project Settings** -> **Environment Variables**:

| Variable | Example Value | Description |
| :--- | :--- | :--- |
| `VITE_API_URL` | `https://speakeasy-api.onrender.com` | The public URL of your Render backend API (no trailing slash). |

---

### Part 2: Render (Backend API Web Service)

In your **Render Dashboard** -> Select `speakeasy-api` Web Service -> **Environment**:

| Variable | Example Value | Description |
| :--- | :--- | :--- |
| `APP_ENV` | `production` | Enables production security checks. |
| `DATABASE_URL` | `postgresql://postgres.[ref]:[pass]@aws-0-[region].pooler.supabase.com:6543/postgres` | Supabase connection string (transaction pooler port `6543` recommended). |
| `DB_SSL_VERIFY` | `false` | Set `false` for Supabase pooler self-signed chain. |
| `LIVEKIT_URL` | `wss://[your-project].livekit.cloud` | Your LiveKit Cloud project URL. |
| `LIVEKIT_API_KEY` | `APIxxxxxxxxx` | LiveKit API Key (from Project Settings -> Keys). |
| `LIVEKIT_API_SECRET` | `secret_xxxxxxxxxxxxxxxxxxxxxxxx` | LiveKit API Secret (must be at least 32 characters in production). |
| `LIVEKIT_AGENT_NAME` | `speakeasy` | Name matching the worker registration. |
| `CORS_ORIGINS` | `https://speakeasy-ai.vercel.app` | Your Vercel frontend URL (exact match, no trailing slash). |
| `ALLOWED_HOSTS` | `*` or `speakeasy-api.onrender.com` | Allowed incoming HTTP hostnames. |
| `ENABLE_DOCS` | `false` | Disables `/docs` Swagger in production. |
| `TRUST_PROXY_HEADERS` | `true` | Required behind Render's reverse proxy for correct rate limiting. |
| `RATE_LIMIT_PER_MINUTE`| `60` | Max API requests per minute per IP. |
| `MAX_REQUEST_BODY_BYTES`| `1000000` | Max request body size (1 MB). |

---

### Part 3: LiveKit Cloud / Agent Host (Voice Agent Worker)

In **LiveKit Cloud Console** (or Koyeb / Docker environment):

| Variable | Example Value | Description |
| :--- | :--- | :--- |
| `APP_ENV` | `production` | Runtime mode. |
| `LOG_LEVEL` | `INFO` | Console log verbosity. |
| `LIVEKIT_URL` | `wss://[your-project].livekit.cloud` | *(Auto-injected on LiveKit Cloud)* LiveKit Cloud URL. |
| `LIVEKIT_API_KEY` | `APIxxxxxxxxx` | *(Auto-injected on LiveKit Cloud)* LiveKit API Key. |
| `LIVEKIT_API_SECRET` | `secret_xxxxxxxxxxxxxxxxxxxxxxxx` | *(Auto-injected on LiveKit Cloud)* LiveKit API Secret. |
| `LIVEKIT_AGENT_NAME` | `speakeasy` | Must match backend dispatch (`speakeasy`). |
| `GROQ_API_KEY` | `gsk_xxxxxxxxxxxxxxxxxxxx` | Groq API Key for high-speed LLM generation. |
| `GROQ_LLM_MODEL` | `openai/gpt-oss-20b` | Groq LLM model name (or `llama-3.3-70b-versatile`). |
| `CARTESIA_API_KEY` | `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx` | Cartesia API Key for real-time STT & TTS. |
| `CARTESIA_VOICE_ID` | `a0e99841-438c-4a64-b679-ae501e7d6091` | Cartesia tutor voice ID. |
| `CARTESIA_MODEL` | `sonic-3` | Cartesia model name. |
| `DATABASE_URL` | `postgresql://postgres.[ref]:[pass]@aws-0-[region].pooler.supabase.com:6543/postgres` | Supabase DB URL for saving transcripts and loading tutor memory. |
| `DB_SSL_VERIFY` | `false` | Set `false` for Supabase pooler certificate chain. |
| `USER_TIMEZONE` | `UTC` | Timezone used for datetime tool calls. |
| `VAD_MIN_SILENCE` | `0.25` | Voice activity detection silence threshold (seconds). |
| `MEMORY_MAX_MESSAGES`| `20` | Max recent messages loaded into agent context. |

---

## 4. Verification Checklist

1. [ ] **Frontend**: Open your Vercel URL in your browser. Verify the UI loads.
2. [ ] **Backend Health**: Visit `https://speakeasy-api.onrender.com/health`. It should return:
   ```json
   {"status":"ok","database":"connected"}
   ```
3. [ ] **Agent Status**:
   - If using LiveKit Cloud, run `lk agent status` or check the Agents tab on cloud.livekit.io. It should show active / ready.
4. [ ] **Live Test**: Click "Start Conversation" in the web UI, allow microphone access, and speak. The agent will greet you and respond in real time!
