#!/usr/bin/env bash
# Activa el puente del Senado en el VPS (ver docs/alojamiento.md). Lo ejecuta el desarrollador: escribe en el VPS.
# Uso: despliegue/local/activar-puente-senado.sh [--probar]
#   sin argumentos: respalda la base, copia los archivos, deja las primeras consultas, activa el temporizador local
#   --probar:       además corre la consulta diaria en el VPS (escribe en la base de producción)
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
vps=${VPS:-atendia-development}
paso() { printf '\n== %s\n' "$*"; }

paso '1/6 Respaldo fresco de la base'
despliegue/respaldar-ingesta.sh

paso '2/6 Carpeta de consultas en el VPS'
ssh -o BatchMode=yes "$vps" 'sudo -n mkdir -p /opt/observatorio/spool && sudo -n chown "$(id -un)" /opt/observatorio/spool'

paso '3/6 Copiar compose.yaml, trabajo.sh y el puente'
tar -C despliegue -cf - compose.yaml trabajo.sh puente-senado | ssh -o BatchMode=yes "$vps" 'sudo -n tar -C /opt/observatorio -xf - --no-same-owner'

paso '4/6 Apuntar la ingesta al puente (URL_SENADO en .env del VPS; no se muestra el archivo)'
ssh -o BatchMode=yes "$vps" "cd /opt/observatorio && sudo -n grep -q '^URL_SENADO=' .env || echo 'URL_SENADO=http://puente:8080/wspublico/tramitacion.php' | sudo -n tee -a .env >/dev/null; sudo -n grep -c '^URL_SENADO=http://puente' .env"

paso '5/6 Traer las consultas con Firefox y copiarlas al VPS (tarda unos 5 minutos)'
node despliegue/local/traer-senado.mjs
ssh -o BatchMode=yes "$vps" 'ls -l /opt/observatorio/spool | tail -n +2'

paso '6/6 Temporizador local de las 08:00'
mkdir -p ~/.config/systemd/user
cp despliegue/local/observatorio-senado.service despliegue/local/observatorio-senado.timer ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now observatorio-senado.timer
systemctl --user list-timers observatorio-senado.timer --no-pager | head -3

if [[ ${1:-} == --probar ]]; then
  paso 'Prueba: consulta diaria en el VPS'
  ssh -o BatchMode=yes "$vps" 'sudo -n /opt/observatorio/trabajo.sh fecha' 2>&1 | tail -15
fi
echo; echo 'Listo.'
