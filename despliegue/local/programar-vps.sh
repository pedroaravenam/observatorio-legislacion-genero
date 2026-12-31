#!/usr/bin/env bash
# Instala en el VPS los temporizadores de despliegue/systemd y apaga el de la carga completa (desde el 30-12-2026 no se
# programa). Sin --aplicar solo muestra las diferencias.
# Uso: despliegue/local/programar-vps.sh [--aplicar]
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../systemd"
vps=${VPS:-atendia-development}
timers=(observatorio-{fecha,parlamentarios,atraso}.timer)
for t in "${timers[@]}"; do
  echo "== $t"
  ssh -n -o BatchMode=yes "$vps" "cat /etc/systemd/system/$t" | diff - "$t" || true
done
echo "== observatorio-completa.timer: $(ssh -n -o BatchMode=yes "$vps" 'systemctl is-enabled observatorio-completa.timer || true')"
[[ ${1:-} == --aplicar ]] || { echo 'Ensayo: nada cambió. Para instalar, agrega --aplicar.'; exit 0; }
tar --mode=0644 -cf - "${timers[@]}" | ssh -o BatchMode=yes "$vps" 'sudo -n tar -C /etc/systemd/system -xf - --no-same-owner'
ssh -n -o BatchMode=yes "$vps" "sudo -n systemctl disable --now observatorio-completa.timer && sudo -n systemctl reset-failed observatorio-completa.service; sudo -n systemctl daemon-reload && sudo -n systemctl restart ${timers[*]} && systemctl list-timers --no-pager 'observatorio-*'"
