#!/bin/bash
set -e
cd "$(dirname "$0")"

echo "============================================"
echo "  MUN System - Docker Deploy"
echo "============================================"
echo ""

if [ ! -f ".env" ] || ! grep -q "^JWT_SECRET=" .env || [ -z "$(grep "^JWT_SECRET=" .env | cut -d'=' -f2)" ]; then
    JWT_SECRET=$(openssl rand -hex 32 2>/dev/null || node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
    echo "JWT_SECRET=$JWT_SECRET" > .env
    echo "[Setup] Generated JWT secret"
fi

echo "[1/2] Building Docker image..."
docker build -t mun-system:latest .

echo "[2/2] Starting services..."
docker compose up -d

echo ""
echo "  Status:  docker compose ps"
echo "  Logs:    docker compose logs -f"
echo "  Stop:    docker compose down"
