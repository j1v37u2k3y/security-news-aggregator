#!/usr/bin/env bash
# Start both backend and frontend in parallel

set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"

# Set up backend venv if needed
cd "$ROOT/backend"
if [ ! -d venv ]; then
  echo "Creating backend venv..."
  python3.13 -m venv venv
fi
source venv/bin/activate
if ! python3 -c "import fastapi" 2>/dev/null; then
  echo "Installing backend dependencies..."
  pip install -r requirements.txt
fi

# Install frontend deps if needed
cd "$ROOT/frontend"
if [ ! -d node_modules ]; then
  echo "Installing frontend dependencies..."
  npm install
fi

echo ""
echo "Starting SecFeed..."
echo "  Backend:  http://localhost:8000"
echo "  Frontend: http://localhost:5173"
echo ""

# Start backend
cd "$ROOT/backend"
uvicorn main:app --reload --port 8000 &
BACKEND_PID=$!

# Start frontend
cd "$ROOT/frontend"
npm run dev &
FRONTEND_PID=$!

# Wait and clean up on Ctrl+C
trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit" INT TERM
wait $BACKEND_PID $FRONTEND_PID
