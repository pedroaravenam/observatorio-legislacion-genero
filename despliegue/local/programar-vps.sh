#!/usr/bin/env bash
# Instala en el VPS los temporizadores de despliegue/systemd. Sin --aplicar solo muestra las diferencias.
# Uso: despliegue/local/programar-vps.sh [--aplicar]
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../systemd"
vps=${VPS:-atendia-development}
timers=(observatorio-{fecha,parlamentarios,atraso,completa}.timer)
for t in "${timers[@]}"; do
  echo "== $t"
  ssh -n -o BatchMode=yes "$vps" "cat /etc/systemd/system/$t" | diff - "$t" || true
done
[[ ${1:-} == --aplicar ]] || { echo 'Ensayo: nada cambió. Para instalar, agrega --aplicar.'; exit 0; }
tar --mode=0644 -cf - "${timers[@]}" | ssh -o BatchMode=yes "$vps" 'sudo -n tar -C /etc/systemd/system -xf - --no-same-owner'
ssh -n -o BatchMode=yes "$vps" "sudo -n systemctl daemon-reload && sudo -n systemctl restart ${timers[*]} && systemctl list-timers --no-pager 'observatorio-*'"
