#!/usr/bin/env bash
#
# watchdog.sh — vigila que AvizorChart.dev siga en pie y avisa por Telegram
#
# POR QUÉ EXISTE
# ──────────────
# La web debe estar disponible 24/7, pero nadie vigilaba si lo estaba. El 502 se
# descubría abriendo la página. Esto lo comprueba cada pocos minutos, intenta
# levantar lo que se haya caído y, si no puede, avisa al móvil.
#
# INSTALACIÓN (una sola vez, en el servidor)
#   chmod +x /var/www/AvizorChart/watchdog.sh
#   crontab -e
#   y añadir esta línea:
#   */5 * * * * /var/www/AvizorChart/watchdog.sh >> /var/log/avizor-watchdog.log 2>&1
#
# El token de Telegram se lee del .env del backend: aquí no se escribe ningún
# secreto, y este archivo puede estar en el repositorio sin problema.
#
set -uo pipefail

RAIZ="/var/www/AvizorChart"
ENV_BACK="$RAIZ/backend/.env"
ESTADO="/var/lib/avizor-watchdog.estado"   # para no repetir el mismo aviso cada 5 min
DOMINIO="https://avizorchart.dev"

mkdir -p "$(dirname "$ESTADO")"
ahora() { date '+%Y-%m-%d %H:%M:%S'; }
registrar() { echo "[$(ahora)] $*"; }

# ── Aviso por Telegram ───────────────────────────────────────────────────────
avisar() {
  local texto="$1"
  [ -f "$ENV_BACK" ] || return 0
  local token chat
  token=$(grep -E '^TELEGRAM_BOT_TOKEN=' "$ENV_BACK" | head -1 | cut -d= -f2- | tr -d '"'"'"' \r')
  chat=$(grep -E '^TELEGRAM_CHAT_ID=' "$ENV_BACK" | head -1 | cut -d= -f2- | tr -d '"'"'"' \r')
  [ -n "$token" ] && [ -n "$chat" ] || { registrar "sin token o chat_id en .env: no se puede avisar"; return 0; }
  curl -fsS -o /dev/null --max-time 10 \
    "https://api.telegram.org/bot${token}/sendMessage" \
    --data-urlencode "chat_id=${chat}" \
    --data-urlencode "text=${texto}" || registrar "no se pudo enviar el aviso de Telegram"
}

# ── Comprobación de un servicio ──────────────────────────────────────────────
# $1 = nombre del servicio · $2 = URL que debe responder · $3 = nombre legible
comprobar() {
  local servicio="$1" url="$2" nombre="$3"
  if curl -fsS -o /dev/null --max-time 5 "$url"; then
    echo "ok"
    return 0
  fi
  registrar "$nombre NO responde en $url · intentando reiniciar"
  systemctl restart "$servicio"
  # Un arranque de Next tarda unos segundos; se le dan 30.
  for _ in $(seq 1 30); do
    sleep 1
    if curl -fsS -o /dev/null --max-time 5 "$url"; then
      registrar "$nombre recuperado tras reiniciar"
      echo "recuperado"
      return 0
    fi
  done
  registrar "$nombre SIGUE caído tras reiniciar"
  echo "caido"
  return 1
}

estado_back=$(comprobar avizor-backend  "http://127.0.0.1:8000/docs" "Backend")
estado_front=$(comprobar avizor-frontend "http://127.0.0.1:3000"      "Frontend")

# ── ¿Por qué se cayó? Lo más útil para el aviso ──────────────────────────────
pistas=""
if [ "$estado_front" = "caido" ] || [ "$estado_back" = "caido" ]; then
  if ! [ -f "$RAIZ/frontend/.next/BUILD_ID" ]; then
    pistas="No existe .next/BUILD_ID: falta compilar el frontend (build a medias)."
  elif dmesg 2>/dev/null | tail -200 | grep -qi 'out of memory\|oom-killer'; then
    pistas="El sistema se quedó sin memoria y mató un proceso (añade intercambio)."
  else
    pistas="Mira: journalctl -u avizor-frontend -n 50 --no-pager"
  fi
fi

# ── Aviso, pero solo cuando cambia el estado ─────────────────────────────────
estado_actual="back=$estado_back front=$estado_front"
estado_previo=$(cat "$ESTADO" 2>/dev/null || echo "")

if [ "$estado_actual" != "$estado_previo" ]; then
  if [ "$estado_back" = "caido" ] || [ "$estado_front" = "caido" ]; then
    avisar "🔴 AvizorChart CAÍDO
Backend: $estado_back
Frontend: $estado_front
$pistas
$DOMINIO"
  elif [ "$estado_back" = "recuperado" ] || [ "$estado_front" = "recuperado" ]; then
    avisar "🟡 AvizorChart se había caído y el vigilante lo ha levantado
Backend: $estado_back
Frontend: $estado_front"
  elif [ -n "$estado_previo" ]; then
    avisar "🟢 AvizorChart vuelve a funcionar con normalidad"
  fi
  echo "$estado_actual" > "$ESTADO"
fi

# ── Espacio en disco: un disco lleno también tumba la web ────────────────────
uso=$(df --output=pcent "$RAIZ" 2>/dev/null | tail -1 | tr -dc '0-9')
if [ -n "$uso" ] && [ "$uso" -ge 90 ]; then
  registrar "disco al ${uso}%"
  marca="/var/lib/avizor-watchdog.disco"
  if [ ! -f "$marca" ] || [ "$(find "$marca" -mtime +1 2>/dev/null)" ]; then
    avisar "⚠️ AvizorChart: el disco está al ${uso}%. Si se llena, la web se cae."
    touch "$marca"
  fi
fi

[ "$estado_back" = "caido" ] || [ "$estado_front" = "caido" ] && exit 1
exit 0
