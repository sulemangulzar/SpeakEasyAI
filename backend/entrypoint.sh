#!/bin/sh
set -e

# If an explicit command was passed (e.g. "python -m ..."), run it
if [ "$1" = "agent" ] || [ "$SERVICE_TYPE" = "agent" ]; then
    echo "Starting SpeakEasy LiveKit Agent Worker..."
    shift 2>/dev/null || true
    exec python -m backend.agent.agent start "$@"
elif [ "$1" = "api" ] || [ "$SERVICE_TYPE" = "api" ]; then
    echo "Starting SpeakEasy FastAPI Backend..."
    shift 2>/dev/null || true
    exec uvicorn backend.main:app --host 0.0.0.0 --port "${PORT:-8000}" "$@"
elif [ "$#" -gt 0 ]; then
    exec "$@"
else
    exec uvicorn backend.main:app --host 0.0.0.0 --port "${PORT:-8000}"
fi
