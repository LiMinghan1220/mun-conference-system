#!/bin/bash
set -e
cd "$(dirname "$0")"

echo "============================================"
echo "  MUN Conference System - One-Click Deploy"
echo "============================================"
echo ""

PKG_MGR=""
if command -v apt-get &>/dev/null; then PKG_MGR="apt-get"
elif command -v dnf &>/dev/null; then PKG_MGR="dnf"
elif command -v yum &>/dev/null; then PKG_MGR="yum"
elif command -v apk &>/dev/null; then PKG_MGR="apk"
fi

if ! command -v node &>/dev/null || [ "$(node -v | cut -d'v' -f2 | cut -d'.' -f1)" -lt 18 ]; then
    echo "[Setup] Installing Node.js 18+..."
    case "$PKG_MGR" in
        apt-get) sudo apt-get update -qq; sudo apt-get install -y -qq curl; curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -; sudo apt-get install -y -qq nodejs ;;
        dnf) curl -fsSL https://rpm.nodesource.com/setup_18.x | sudo -E bash -; sudo dnf install -y nodejs ;;
        yum) curl -fsSL https://rpm.nodesource.com/setup_18.x | sudo -E bash -; sudo yum install -y nodejs ;;
        apk) sudo apk add --no-cache nodejs npm ;;
        *) echo "ERROR: Install Node.js >= 18 manually: https://nodejs.org"; exit 1 ;;
    esac
fi
echo "[Check] Node.js $(node -v)"

if [ "$PKG_MGR" = "apt-get" ] && ! command -v make &>/dev/null; then
    echo "[Setup] Installing build tools..."
    sudo apt-get install -y -qq build-essential python3
elif [ "$PKG_MGR" = "dnf" ] && ! command -v make &>/dev/null; then
    sudo dnf install -y make gcc gcc-c++ python3
elif [ "$PKG_MGR" = "yum" ] && ! command -v make &>/dev/null; then
    sudo yum install -y make gcc gcc-c++ python3
fi

if [ -d "node_modules" ]; then
    echo "[Skip] Dependencies already installed."
else
    echo "[1/2] Installing dependencies..."
    npm install --omit=dev
fi

mkdir -p data uploads

echo "[2/2] Starting server..."
echo ""
echo "  URL:    http://localhost:${PORT:-3000}"
echo "  Admin:  admin / admin123"
echo ""
node src/server.js
