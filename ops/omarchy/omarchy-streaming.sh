#!/usr/bin/env bash
# Omarchy en vivo · se lanza DENTRO de la VM de Omarchy (Carlos, 15-dic-2026).
# Deja el escritorio saliendo por dos WebSocket locales (wayvnc) y, si se le da el token, el túnel de Cloudflare:
#   127.0.0.1:6080  control (ver y manejar)      127.0.0.1:6081  solo ver (sin teclado ni ratón)
# Nada escucha fuera de la propia VM: solo el túnel llega a esos puertos, y al túnel solo llega admira.live
# (Cloudflare Access con token de servicio). Guía completa: docs/OMARCHY-STREAMING.md.
#
# SIN PROBAR EN UNA VM REAL: escrito desde la nube. Léelo antes de lanzarlo.
#
#   ./omarchy-streaming.sh              instala wayvnc y los dos servicios de usuario
#   ./omarchy-streaming.sh --tunel      además instala cloudflared y pide el token del túnel (no se ve ni se guarda aquí)
#   ./omarchy-streaming.sh --aislar     además corta con ufw la salida de la VM hacia la red de la oficina
#   ./omarchy-streaming.sh --estado     qué está corriendo (no toca nada)
set -euo pipefail
[ "$(id -u)" -ne 0 ] || { echo "Lánzalo con tu usuario de Omarchy, no como root." >&2; exit 1; }

TUNEL=0; AISLAR=0; ESTADO=0
for a in "$@"; do case "$a" in --tunel) TUNEL=1 ;; --aislar) AISLAR=1 ;; --estado) ESTADO=1 ;; *) echo "Opción desconocida: $a" >&2; exit 1 ;; esac; done

UNIDADES="$HOME/.config/systemd/user"
estado() {
  for s in omarchy-vivo-control omarchy-vivo-ver; do printf '%-22s %s\n' "$s" "$(systemctl --user is-active "$s.service" 2>/dev/null || true)"; done
  printf '%-22s %s\n' "cloudflared" "$(systemctl is-active cloudflared.service 2>/dev/null || true)"
  ss -ltn 2>/dev/null | grep -E ':(6080|6081)\b' || echo "(nada escuchando en 6080/6081)"
}
if [ "$ESTADO" = 1 ]; then estado; exit 0; fi

sudo pacman -S --needed --noconfirm wayvnc

mkdir -p "$UNIDADES" "$HOME/.config/omarchy-vivo"
# Sin contraseña de VNC a propósito: solo escucha en 127.0.0.1 y quien decide quién entra es admira.live.
: > "$HOME/.config/omarchy-vivo/wayvnc.conf"

unidad() {  # nombre · puerto · opciones extra
  cat > "$UNIDADES/$1.service" <<UNIT
[Unit]
Description=Omarchy en vivo · $1
PartOf=graphical-session.target
After=graphical-session.target

[Service]
ExecStart=/usr/bin/wayvnc -C %h/.config/omarchy-vivo/wayvnc.conf -S %t/$1.sock -r -f 30 $3 ws:127.0.0.1:$2
Restart=always
RestartSec=3

[Install]
WantedBy=graphical-session.target
UNIT
}
unidad omarchy-vivo-control 6080 ""
unidad omarchy-vivo-ver 6081 "-d"

systemctl --user daemon-reload
systemctl --user enable --now omarchy-vivo-control.service omarchy-vivo-ver.service

if [ "$TUNEL" = 1 ]; then
  sudo pacman -S --needed --noconfirm cloudflared
  echo "Pega el token del túnel (Zero Trust → Networks → Tunnels → tu túnel). No se muestra al escribir:"
  read -rs TOKEN; echo
  [ -n "$TOKEN" ] || { echo "Token vacío: no se instala el túnel." >&2; exit 1; }
  sudo cloudflared service install "$TOKEN"
  unset TOKEN
fi

if [ "$AISLAR" = 1 ]; then
  # Quien maneja el escritorio tiene una terminal dentro de la oficina: se le corta el paso al resto de la red.
  PUERTA="$(ip route show default | awk '/default/ {print $3; exit}')"
  [ -n "$PUERTA" ] || { echo "No encuentro la puerta de enlace: no toco el cortafuegos." >&2; exit 1; }
  sudo ufw allow out to "$PUERTA"                      # DNS y salida a internet por la puerta de enlace
  for red in 10.0.0.0/8 172.16.0.0/12 192.168.0.0/16 169.254.0.0/16; do sudo ufw deny out to "$red"; done
  sudo ufw --force enable
  sudo ufw status verbose
fi

sleep 2
estado
echo "Hecho. Si los dos servicios no salen «active», mira: journalctl --user -u omarchy-vivo-control -n 30"
