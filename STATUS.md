# Estado del trabajo

## Resumen

Ajuste publicado el 24: versión funcional **f0397ed**, con el retrato más pequeño y flotante a la izquierda dentro del bloque completo de autoría. Ancho de 8rem en escritorio y 6rem en pantallas de hasta 30rem (máximo 35 % del bloque); los párrafos rodean la foto según su altura y el ancho disponible. CI 45456651610 en verde y despliegue 45456651740 correcto, con contenedor sano y comprobaciones HTTP públicas aprobadas. Revisión local en ambas páginas a 320, 375, 768 y 1280 px sin desbordes ni errores; tipos, 16 pruebas y compilación correctos. Los últimos commits solo documentan el cierre. La publicación se ejecutó desde GitHub, sin conexiones SSH desde el computador del desarrollador.

Fecha: 2026-12-07 (bloqueo del Senado y descarga con Firefox); clasificador al 2026-11-30; diseño al 2026-11-24. **Publicado:** https://legislaciongenero.cl. La versión anterior **51418bf** incorporó: foto del autor con fondo natural, presentación en primera persona y enlace explícito al repositorio de GitHub, compartidos por Inicio y Cómo funciona. CI 45453652888 en verde y despliegue 45453652937 correcto; contenedor sano y seis comprobaciones públicas HTTP correctas (incluida la foto). Los últimos commits documentan el cierre y agregan una comprobación de solo lectura del texto público y de la foto por SHA256. No se modificaron datos ni selección.

**Publicación desde GitHub:** la cuenta SSH correcta es `atendia`; se recuperó de un registro anterior con la misma huella pública. `.github/workflows/publicar.yml` se ejecuta a mano o con un cambio explícito en `despliegue/solicitud-publicacion.txt`, exige CI correcta para el mismo commit y usa el secreto `VPS_SSH_PRIVATE_KEY` del repositorio. La ejecución y la conexión SSH se hacen en el servidor de GitHub, sin usar el computador del desarrollador. Ver [alojamiento](docs/alojamiento.md).

Continúa la operación: nocturno y cola de validación. La carga completa dejó de programarse el 30-12 (ganancia marginal). El pulido del 15 de noviembre sigue integrado; ver [aplicación y verificación](docs/diseno/revision-2026-11-15/APLICACION.md).

El sitio muestra la selección de género: **1.467 proyectos** de los 18.666 boletines del Senado (1990–2026), al 14 de noviembre. Tiene cinco secciones:

- **Inicio (`/`):** portada de contexto, un ensayo con cifras al margen (qué cuenta como legislación de género, cuánto se legisla, 16 leyes hito, quién presenta y qué prospera, temas, estado actual y quién hace el sitio). Los enlaces antiguos al buscador (`/?tema=…`) redirigen a `/proyectos`.
- **Panorama:** estados, gráfico anual, niveles de relación con el género, origen, autoría por sexo, temas por período, proyectos en tramitación (etapa y último trámite), tiempo hasta ser ley y los 15 parlamentarios con más proyectos.
- **Proyectos (`/proyectos`):** búsqueda de texto completo y filtros por tema, año, estado, origen, cámara de origen, autor y autoría según el sexo de quienes firman; descargas CSV y JSON con los mismos filtros. Cada ficha trae tramitación, autores con su reseña de la BCN, motivo y nivel de relación con el género, y enlaces a la ficha del Senado, al texto y a la ley.
- **Actualidad:** últimos trámites, proyectos recién ingresados y últimas leyes; avisa si el Senado lleva más de 72 horas sin entregar datos.
- **Cómo funciona:** criterio, fuentes, límites, autoría, contacto y apoyo.

Modo claro y oscuro con selector en la cabecera (por defecto sigue al sistema). La selección vive en la tabla `clasificacion_genero` del VPS y es el único universo del sitio; un boletín fuera de ella responde 404. Los datos de autoría, contacto y canales de aporte están en `sitio/src/lib/sitio.ts`.

Los proyectos nuevos los decide un agente que aplica `despliegue/clasificador/criterio.md`, hoy **`agente-4d24a3e2`** (28 de noviembre: tres reglas nuevas tras validar la cola). El criterio se afinó del 24 al 27 contra todos los casos conocidos: 31 desacuerdos de la cola, 29 de una muestra aleatoria de la selección, 23 pendientes y 50 controles, con las fallas que quedan solo en casos dudosos de confianza baja o media, que van a la cola. Reglas nuevas: pesa más la reducción de brechas de género que la materia; nombrar no es argumentar; los fundamentos cuentan si la medida apunta a la brecha o su efecto recae sobre las mujeres. El agente ahora recibe el articulado del proyecto. Detalle en [la medición](docs/mediciones/mejora-clasificador-2026-11/README.md). El servicio de datos del Senado estuvo caído del 4 al 9 de noviembre y volvió el 10; la consulta diaria funciona desde entonces.

Arquitectura: todo en el VPS Hetzner compartido con Atendia, Compose `observatorio` (PostgreSQL de ingesta, ingesta .NET, exportador a SQLite y sitio SvelteKit con Node detrás del Caddy compartido). Detalle en [docs/alojamiento.md](docs/alojamiento.md).

## Entorno

- VPS: `atendia-development` (116.203.181.6), `/opt/observatorio`. Las escrituras en la base de producción y la instalación de unidades las ejecuta el desarrollador (`! comando`).
- Horarios desde el 30-12 (hora de Chile). Esta máquina: `observatorio-respaldo` y `observatorio-senado` (puente) 06:00, `observatorio-noche` 06:40. VPS: `observatorio-fecha` 06:20, `observatorio-parlamentarios` 06:30, `observatorio-atraso` 07:00. `observatorio-completa` se apaga con `! despliegue/local/programar-vps.sh --aplicar` (pendiente). Los del VPS los instaló el desarrollador el 30-12 con `despliegue/local/programar-vps.sh --aplicar`. `OnFailure=` envía correo por Resend desde `alertas@legislaciongenero.cl`.
- `observatorio-noche` corre los casos de control, los proyectos nuevos y la reevaluación (la pasada sobre la lista v5 solo con `REVISAR_V5=1`). `observatorio-clasificar` se desactivó el 30-12 porque repetía ese trabajo sin los casos de control ni las tandas. Siguen activos temporizadores de medición del proyecto anterior (disponibilidad, cobertura, cambio de Cámara y BCN, sondeo del VPS) y el ejecutor de CI del repositorio privado.
- Correo: Resend envía (alertas desde `alertas@legislaciongenero.cl`, por el subdominio `send`). La recepción de `contacto@legislaciongenero.cl` es Cloudflare Email Routing: MX `route1-3.mx.cloudflare.net` en el dominio raíz y una regla que reenvía a Gmail; funciona desde el 14 de noviembre de 2026. El token de la zona solo lee el estado del enrutamiento; para ver reglas o el registro de actividad hace falta otro.
- Respaldo: `despliegue/respaldar-ingesta.sh` trae cada día un `pg_dump` a `~/respaldos/observatorio/` (7 diarios y 4 domingos; exige 1,5 GB libres) y sube una copia **cifrada** al bucket privado `observatorio-respaldos` de Cloudflare R2 (30 días), con la sesión de `wrangler`. Último respaldo previo a cambios de selección: `ingesta-20261105-1137.dump`.
- Monitor externo: `.github/workflows/monitor.yml` (cada 30 minutos) abre un issue si el sitio no responde o los datos pasan de 72 horas.
- CI: `.github/workflows/ci.yml` en GitHub (.NET con PostgreSQL, sitio, exportador y clasificador).
- Dominio: `legislaciongenero.cl` (NIC Chile, vence el 03-11-2027), DNS en Cloudflare con proxy y SSL «Full (strict)». Token de Cloudflare limitado a la zona en `~/.config/observatorio-genero/cloudflare.token` (no versionado).
- Disco de esta máquina: 82 % tras eliminar el 5 de noviembre 328 volúmenes de pruebas de este proyecto.

## Próximo paso exacto

**Diseño:** pulido aprobado publicado. Revisar en un teléfono real el teclado virtual y, cuando sea posible, con lector de pantalla. Las propuestas editoriales siguen separadas; no se aplicaron recortes ni cambios de texto.

0. **Clasificación:** criterio `agente-4d24a3e2` desde el 28 de noviembre. Noches del 28 al 30 sin fallos (controles 54/54 el 29; 115, 101 y 94 decididos; cambios 19 → 13 → 2). Cola del 29–30 validada y aplicada el 30 (`veredictos-cola-2026-11-30.json`: 15 incluye, 9 excluye; respaldo previo `ingesta-20261130-2247.dump`; cola en 0). Quedan unas 985 decisiones con criterios anteriores y 930 inclusiones v5 por repasar (~95 por noche). **Bloqueo del Senado (desde el 30-11):** Cloudflare pone un desafío (HTTP 403) delante de todo `senado.cl`, también de la API de tramitación, desde esta máquina y desde el VPS: la ingesta del VPS (fecha y carga completa) falla cada día y el sitio quedó con datos del 30-11 (issue #2 del monitor). El 7-12 se midió que **Firefox sin interfaz (Playwright) pasa** (datos y PDF); curl, Chromium y Chrome no. Excepción autorizada por el desarrollador: el clasificador descarga los documentos con Firefox cuando curl recibe el bloqueo (`descarga-senado.mjs`). **Firefox NO pasa desde el VPS** (probado el 7-12): el bloqueo también depende de la IP. **Puente activo desde el 7-12:** `traer-senado.mjs` (esta máquina, temporizador `observatorio-senado` 08:00) baja con Firefox las consultas por fecha y las copia al VPS; el servicio `puente` las sirve a la ingesta (`URL_SENADO` en `.env` del VPS). La ingesta del 7-12 cargó 254 proyectos nuevos y 23 actualizados; el sitio muestra datos del 7-12 (selección 1.291). Detalle en [alojamiento](docs/alojamiento.md). Límites: no cubre la carga completa (falla mientras dure el bloqueo; próxima ~28-12) y depende de que esta máquina esté encendida a las 08:00. La noche clasifica 85 proyectos nuevos por tanda (`TANDA_NUEVOS`, los 254 en tres noches). La baja de la selección visible (1.467 el 14-11, 1.089 el 30-12) se debe, según el desarrollador (30-12), a proyectos en cola que debe revisar. 6889-07 sigue sin texto legible.
1. Atender la cola de validación cuando llegue el aviso por correo (desde 20 casos). Vacía desde el 30 de noviembre.
2. Opcional: revisar los nombres de las 16 leyes hito (`sitio/src/lib/server/contexto.ts`).
3. Mirar el correo de resumen de la noche del 6 de noviembre (casos de control y reevaluación con el criterio `agente-05f93dc5`), que quedó sin revisar.
4. Guardar `~/.config/observatorio-genero/respaldo.clave` en el gestor de contraseñas: sin ella las copias de R2 no se pueden leer.

## Pendientes priorizados

Sobre el Senado quedan por conversar (30-12): el límite a las copias del puente, no seguir escalando si bloquea también Firefox, medir si los datos abiertos de la Cámara sirven de respaldo y apagar las mediciones del proyecto anterior (ver 3).

1. Definir el control semanal de exclusiones (unas 5 al azar) y qué hacer con los 26 de los 50 casos propuestos que no se validaron (`docs/mediciones/casos-a-validar-2026-11-05.md`).
2. Verificar con una fuente el sexo de los 7 autores corregidos a mano (`datos/referencia/alias-autores.csv`).
3. Decidir si se detienen los temporizadores de medición del proyecto anterior y el ejecutor de CI del repositorio privado.
4. Incorporar las votaciones de la Cámara y los textos de la BCN.
5. Revisar los términos de reutilización de datos de las tres fuentes.

## Riesgos activos

- **El puente puede servir copias antiguas:** `servidor.mjs` no mira la fecha de los archivos, así que sin consulta de la mañana la ingesta podría cargar datos viejos como si fueran de hoy (visto en el código, no observado). Propuesto y sin decidir: rechazar copias de más de 12 horas.
- **El bloqueo del Senado no se va a levantar por solicitud (respuesta del 30-12):** no hay excepciones ni vía para aplicaciones de terceros. El puente con Firefox pasa a ser la única fuente y puede dejar de funcionar cualquier día.
- **La consulta por fecha falla por ratos:** del 26 al 29-12 el Senado rechazó todas las fechas de 14 a 21 días atrás. El 30 funcionó solo con la fecha del 16-12. Probablemente vencen las consultas amplias. El arreglo (probar fechas más recientes) se publicó el 30-12 (cf8ee81).
- **El servicio de datos del Senado puede volver a caer.** Entre el 4 y el 9 de noviembre de 2026 `wspublico/tramitacion.php` respondió «No existe el número de boletín solicitado» tras 30 segundos; volvió el 10 sin aviso. Mientras falla, el sitio conserva los últimos datos, la alerta de atraso llega por correo y Actualidad lo avisa. No hay fuente de respaldo.
- El texto de la portada es interpretación del Observatorio sobre cifras calculadas; las pruebas de consistencia no cubren las cifras de la portada ni los bloques nuevos de Panorama (niveles, en tramitación, leyes por sexo de quienes firman).
- VPS compartido con RAM justa (swap en uso) y con la firma electrónica de Centro Alma. Redes y volúmenes separados. El Caddy es de la plataforma educativa: si la recrea desde otra copia de su Compose, el observatorio pierde la red `observatorio-edge`.
- Las decisiones del agente sobre proyectos nuevos son automáticas. El desarrollador validó 24 casos el 5 de noviembre y coincidió con el agente en las 24 exclusiones, pero eso no mide el acierto total y no hay revisión sistemática de lo nuevo. Dependen del CLI de Claude y de la sesión iniciada en esta máquina: si está apagada, no se clasifica (a las 48 horas llega un aviso). Codex quedó excluido el 13 de noviembre (sus errores salían con confianza alta).
- Cambiar `criterio.md` cambia su versión y hace que la pasada nocturna vuelva a evaluar cientos de decisiones (llamadas con costo): hay que detener `observatorio-noche.timer` antes de editarlo.
- La copia de R2 depende de la sesión de `wrangler` (si caduca, el respaldo avisa por correo) y de la clave `respaldo.clave`.
- El sexo de senadores y de quienes la Cámara no informa es un dato derivado de la BCN o corregido a mano; el sitio lo declara en «Cómo funciona».
- Los enlaces a documentos completos fallan cuando la fuente no responde; el sitio lo advierte en cada ficha.

## Enlaces

- [Plan](PLAN.md)
- [Instrucciones para agentes](AGENTS.md)
- [Documentación técnica](docs/documentacion-tecnica.md)
- [Alojamiento y operación](docs/alojamiento.md)
- [Sitio](sitio/README.md)
- [Historial](docs/history/HISTORIAL.md)
- [Revisión de la lista v5, 5 de noviembre](docs/mediciones/revision-v5-2026-11-05.md)
