#!/usr/bin/env bash
# Build the static feed data, then run the frontend dev server against it.
# This mirrors how the site is served in production (static JSON + static app).

set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"

# Set up the backend venv if needed (used only to fetch feeds and write JSON).
cd "$ROOT/backend"
if [ ! -d venv ]; then
  echo "Creating backend venv..."
  python3.13 -m venv venv
fi
source venv/bin/activate
if ! python3 -c "import httpx" 2>/dev/null; then
  echo "Installing backend dependencies..."
  pip install -r requirements.txt
fi

# Fetch all sources and write frontend/public/data/{feeds,sources}.json.
echo "Fetching feeds..."
python build_static.py

# Install frontend deps if needed.
cd "$ROOT/frontend"
if [ ! -d node_modules ]; then
  echo "Installing frontend dependencies..."
  npm install
fi

echo ""
echo "Starting SecFeed..."
echo "  Frontend: http://localhost:5173"
echo "  (Re-run this script to refresh the feed data.)"
echo ""

npm run dev
