#!/usr/bin/env bash
# One-command bootstrap for a Nebius AI Cloud Ubuntu VM (CPU or GPU instance)
set -euo pipefail

echo "[SightOps] Installing Docker & Docker Compose on Nebius AI Cloud VM..."
sudo apt-get update -y
sudo apt-get install -y ca-certificates curl git docker.io docker-compose-plugin
sudo systemctl enable --now docker

if [ ! -d "/opt/sightops-nebius" ]; then
  sudo git clone https://github.com/zhangzhen5210722-coder/sightops-nebius.git /opt/sightops-nebius
fi

cd /opt/sightops-nebius
if [ ! -f ".env" ]; then
  cp .env.example .env
  echo "[SightOps] Created .env from .env.example — fill NEBIUS_API_KEY / NVIDIA_API_KEY / TAVILY_API_KEY."
fi

sudo docker compose up -d --build
echo "[SightOps] Live on Nebius AI Cloud at http://$(curl -s ifconfig.me):8080/api/health"
