// Puente del Senado: sirve, con la misma forma que `wspublico/tramitacion.php`, respuestas ya descargadas.
// Desde el 30 de noviembre de 2026 Cloudflare bloquea al VPS (también a Firefox), así que las respuestas se
// descargan en la máquina del desarrollador y se copian a /spool (despliegue/local/traer-senado.mjs).
// GET /wspublico/tramitacion.php?fecha=DD/MM/AAAA -> /spool/fecha-DD-MM-AAAA.xml
// GET /wspublico/tramitacion.php?boletin=N       -> /spool/boletin-N.xml
// Lo que no esté en la carpeta responde 404 (la ingesta lo trata como rechazo del Senado).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const spool = process.env.SPOOL || '/spool';
const puerto = Number(process.env.PUERTO || 8080);

export function archivoPara(url) {
	const u = new URL(url, 'http://puente');
	if (u.pathname !== '/wspublico/tramitacion.php') return null;
	const fecha = u.searchParams.get('fecha');
	const boletin = u.searchParams.get('boletin');
	if (fecha && /^\d{2}\/\d{2}\/\d{4}$/.test(fecha)) return `fecha-${fecha.replaceAll('/', '-')}.xml`;
	if (boletin && /^\d{1,6}$/.test(boletin)) return `boletin-${boletin}.xml`;
	return null;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
	createServer(async (req, res) => {
		const nombre = archivoPara(req.url ?? '');
		try {
			if (!nombre) throw new Error('consulta no admitida');
			const datos = await readFile(`${spool}/${nombre}`);
			res.writeHead(200, { 'content-type': 'text/xml; charset=utf-8' }).end(datos);
		} catch {
			res.writeHead(404, { 'content-type': 'text/plain' }).end('No hay copia de esa consulta.');
		}
	}).listen(puerto, () => console.log(`puente-senado en :${puerto}, carpeta ${spool}`));
}
