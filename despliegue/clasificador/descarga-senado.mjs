// Descarga de documentos del Senado con Firefox sin interfaz, para cuando Cloudflare bloquea `curl`.
// Desde el 30 de noviembre de 2026 todo senado.cl responde un desafío («Just a moment...», HTTP 403) a `curl`, a
// Chromium y a Chrome sin interfaz; Firefox sin interfaz pasa (medido el 7 de diciembre de 2026). Excepción decidida
// por el desarrollador (ver AGENTS.md). Se usa solo como respaldo cuando `curl` recibe la página de bloqueo.
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const requerir = createRequire(join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'sitio', 'package.json'));
let navegador = null;
let cola = Promise.resolve();

async function abrir() {
	if (!navegador) {
		const { firefox } = requerir('playwright');
		navegador = await firefox.launch({ headless: true });
	}
	return navegador;
}

/** Descarga `url` en `archivo` con Firefox. Devuelve true si el navegador entregó un archivo o una respuesta. */
export function descargarConNavegador(url, archivo) {
	// Una descarga a la vez: no cargamos más al Senado de lo que haría una persona.
	const turno = cola.then(() => descargar(url, archivo));
	cola = turno.catch(() => {});
	return turno;
}

async function descargar(url, archivo) {
	const contexto = await (await abrir()).newContext({ acceptDownloads: true });
	try {
		const pagina = await contexto.newPage();
		const descarga = pagina.waitForEvent('download', { timeout: 60_000 }).catch(() => null);
		const respuesta = await pagina.goto(url, { timeout: 60_000, waitUntil: 'domcontentloaded' }).catch((e) => (String(e.message).includes('Download is starting') ? 'descarga' : null));
		const d = await descarga;
		if (d) { await d.saveAs(archivo); return true; }
		if (respuesta && respuesta !== 'descarga') { (await import('node:fs')).writeFileSync(archivo, await respuesta.body()); return true; }
		return false;
	} finally {
		await contexto.close();
	}
}

export async function cerrarNavegador() {
	if (navegador) await navegador.close();
	navegador = null;
}
