#!/usr/bin/env bash
#
# deploy.sh — despliegue de AvizorChart.dev sin dejar la web caída
#
# POR QUÉ EXISTE
# ──────────────
# El despliegue se hacía a mano y empezaba por «rm -rf .next». Si el build
# fallaba, se interrumpía con Ctrl+C o el servidor se quedaba sin memoria, la
# web se quedaba literalmente sin nada que servir: nginx respondía 502 hasta que
# alguien se daba cuenta y volvía a compilar. Y compilar son de 3 a 6 minutos.
#
# QUÉ HACE DISTINTO
# ─────────────────
#   1. Compila a una carpeta NUEVA (.next.nuevo). La web sigue sirviendo la
#      versión anterior mientras tanto.
#   2. Solo si el build termina bien, cambia la carpeta por la buena y reinicia.
#      La web queda cortada los 2-5 segundos del reinicio, no 6 minutos.
#   3. Comprueba que responde. Si no responde, VUELVE a la versión anterior sola.
#   4. Si algo falla, lo dice claro y deja la web como estaba.
#
# USO
#   cd /var/www/AvizorChart && ./deploy.sh
#
# Opciones:
#   --sin-git     No hace git pull (desplegar lo que ya hay en disco)
#   --solo-back   Solo backend (no recompila el frontend)
#
set -uo pipefail

RAIZ="/var/www/AvizorChart"
FRONT="$RAIZ/frontend"
BACK="$RAIZ/backend"
ESPERA_ARRANQUE=90          # segundos máximos esperando a que la web responda

SIN_GIT=0
SOLO_BACK=0
for arg in "$@"; do
  case "$arg" in
    --sin-git)   SIN_GIT=1 ;;
    --solo-back) SOLO_BACK=1 ;;
    *) echo "Opción desconocida: $arg"; exit 2 ;;
  esac
done

rojo()  { printf '\033[31m%s\033[0m\n' "$*"; }
verde() { printf '\033[32m%s\033[0m\n' "$*"; }
info()  { printf '\033[36m==> %s\033[0m\n' "$*"; }

fallar() { rojo "FALLO: $*"; exit 1; }

[ -d "$RAIZ" ] || fallar "no existe $RAIZ"
cd "$RAIZ" || fallar "no se puede entrar en $RAIZ"

# ── Aviso de memoria ─────────────────────────────────────────────────────────
# Compilar Next mientras la web sigue sirviendo consume bastante RAM. En un VPS
# justo de memoria, el sistema mata el build a media faena (OOM) y el resultado
# parece «se ha colgado». Con área de intercambio no pasa.
ram_mb=$(free -m | awk '/^Mem:/ {print $2}')
swap_mb=$(free -m | awk '/^Swap:/ {print $2}')
if [ "${ram_mb:-0}" -lt 3000 ] && [ "${swap_mb:-0}" -lt 1000 ]; then
  rojo "AVISO: ${ram_mb} MB de RAM y solo ${swap_mb} MB de intercambio."
  rojo "       El build de Next puede quedarse sin memoria y morir a medias."
  rojo "       Para añadir 2 GB de intercambio (una sola vez, permanente):"
  echo  "         fallocate -l 2G /swapfile && chmod 600 /swapfile"
  echo  "         mkswap /swapfile && swapon /swapfile"
  echo  "         echo '/swapfile none swap sw 0 0' >> /etc/fstab"
  echo
fi

# ── Código ───────────────────────────────────────────────────────────────────
if [ "$SIN_GIT" -eq 0 ]; then
  info "Bajando cambios del repositorio"
  git pull --ff-only || fallar "git pull. ¿Hay cambios locales sin guardar en el servidor?"
fi

# ── Backend ──────────────────────────────────────────────────────────────────
info "Dependencias del backend"
# shellcheck disable=SC1091
source "$BACK/venv/bin/activate" || fallar "no se pudo activar el entorno virtual"
pip install -q -r "$BACK/requirements.txt" || fallar "pip install"

info "Comprobando que el backend al menos compila"
python -m compileall -q "$BACK/routers" "$BACK/api" "$BACK/modulos" \
  || fallar "hay un error de sintaxis en el backend. NO se ha tocado nada en vivo."

# ── Frontend ─────────────────────────────────────────────────────────────────
if [ "$SOLO_BACK" -eq 0 ]; then
  cd "$FRONT" || fallar "no existe $FRONT"

  info "Dependencias del frontend"
  npm ci --no-audit --no-fund 2>/dev/null || npm install --no-audit --no-fund \
    || fallar "instalación de dependencias del frontend"

  info "Compilando (3-6 minutos, SIN pulsar Ctrl+C aunque no escriba nada)"
  rm -rf .next.nuevo
  # Aquí está la clave: se compila aparte. La web sigue sirviendo .next.
  if ! NEXT_DIST_DIR=.next.nuevo npm run build; then
    rm -rf .next.nuevo
    fallar "el build ha fallado. La web sigue funcionando con la versión anterior."
  fi
  [ -f .next.nuevo/BUILD_ID ] || { rm -rf .next.nuevo; fallar "el build terminó sin generar BUILD_ID"; }

  info "Cambiando a la versión nueva"
  rm -rf .next.anterior
  [ -d .next ] && mv .next .next.anterior
  mv .next.nuevo .next
fi

# ── Reinicio ─────────────────────────────────────────────────────────────────
info "Reiniciando servicios"
systemctl restart avizor-backend || fallar "no se pudo reiniciar el backend"
[ "$SOLO_BACK" -eq 0 ] && { systemctl restart avizor-frontend || fallar "no se pudo reiniciar el frontend"; }

# ── Comprobación: ¿responde de verdad? ───────────────────────────────────────
info "Esperando a que responda"
ok_front=0; ok_back=0
for _ in $(seq 1 "$ESPERA_ARRANQUE"); do
  [ "$ok_back" -eq 0 ] && curl -fsS -o /dev/null --max-time 3 http://127.0.0.1:8000/docs && ok_back=1
  [ "$ok_front" -eq 0 ] && curl -fsS -o /dev/null --max-time 3 http://127.0.0.1:3000 && ok_front=1
  [ "$ok_front" -eq 1 ] && [ "$ok_back" -eq 1 ] && break
  sleep 1
done

if [ "$ok_front" -eq 0 ] || [ "$ok_back" -eq 0 ]; then
  rojo "La web NO responde tras el despliegue (frontend=$ok_front backend=$ok_back)"
  if [ "$SOLO_BACK" -eq 0 ] && [ -d "$FRONT/.next.anterior" ]; then
    rojo "Volviendo a la versión anterior"
    cd "$FRONT" && rm -rf .next && mv .next.anterior .next
    systemctl restart avizor-frontend
    sleep 5
    if curl -fsS -o /dev/null --max-time 5 http://127.0.0.1:3000; then
      verde "Restaurada la versión anterior: la web vuelve a funcionar."
    else
      rojo "Tampoco responde la anterior. Mira: journalctl -u avizor-frontend -n 50 --no-pager"
    fi
  fi
  echo
  echo "Para ver qué ha pasado:"
  echo "  journalctl -u avizor-frontend -n 50 --no-pager"
  echo "  journalctl -u avizor-backend  -n 50 --no-pager"
  exit 1
fi

# Todo bien: ya se puede tirar la copia anterior.
rm -rf "$FRONT/.next.anterior"
verde "Desplegado y funcionando."
echo "  frontend http://127.0.0.1:3000  ·  backend http://127.0.0.1:8000"
