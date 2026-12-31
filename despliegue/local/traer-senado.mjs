#!/usr/bin/env node
// Descarga con Firefox sin interfaz las consultas por fecha del Senado que la ingesta del VPS necesita y las copia
// a la carpeta del puente en el VPS (ver puente-senado/). Motivo: Cloudflare bloquea al VPS desde el 30-11-2026.
// Uso: node traer-senado.mjs [--sin-subir]   Variables: VPS (atendia-development), SPOOL_VPS (/opt/observatorio/spool).
// La ingesta diaria pide fecha = hoy-21 y, si el Senado la rechaza, hasta hoy-14: se traen esas 8 fechas.
// Si las 8 vienen rechazadas, se sigue con fechas más recientes (hasta hoy-1) hasta la primera con datos.
import { execFile } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const ejecutar = promisify(execFile);
const aqui = dirname(fileURLToPath(import.meta.url));
const vps = process.env.VPS || 'atendia-development';
const destino = process.env.SPOOL_VPS || '/opt/observatorio/spool';
const base = 'https://tramitacion.senado.cl/wspublico/tramitacion.php';

/** Una respuesta válida es XML de proyectos o el aviso «No existe el número…»; el desafío de Cloudflare no lo es. */
export function esRespuestaDelSenado(texto) {
	const t = texto.trimStart();
	return t.startsWith('<proyectos') || (t.startsWith('<div') && t.includes('No existe el n'));
}

export function fechasPosibles(hoy) {
	return Array.from({ length: 21 }, (_, i) => {
		const d = new Date(hoy.getTime() - (21 - i) * 86_400_000);
		return [String(d.getUTCDate()).padStart(2, '0'), String(d.getUTCMonth() + 1).padStart(2, '0'), d.getUTCFullYear()];
	});
}

/** Tras las 8 fechas normales solo se sigue si el Senado contestó pero rechazó todas. */
export function seguirBuscando(consultadas, buenas, conDatos) {
	return consultadas < 8 || (buenas > 0 && !conDatos);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const { firefox } = createRequire(join(aqui, '..', '..', 'sitio', 'package.json'))('playwright');
	const carpeta = join(tmpdir(), 'senado-spool');
	mkdirSync(carpeta, { recursive: true });
	const navegador = await firefox.launch({ headless: true });
	let buenas = 0, consultadas = 0, conDatos = false;
	try {
		const hoy = new Date(Date.now() - 4 * 3_600_000); // fecha de Chile, aproximada
		for (const [dd, mm, aaaa] of fechasPosibles(hoy)) {
			if (!seguirBuscando(consultadas++, buenas, conDatos)) break;
			const contexto = await navegador.newContext();
			try {
				const pagina = await contexto.newPage();
				const r = await pagina.goto(`${base}?fecha=${dd}/${mm}/${aaaa}`, { timeout: 90_000, waitUntil: 'domcontentloaded' });
				const cuerpo = await r.body();
				if (r.status() === 200 && esRespuestaDelSenado(cuerpo.toString('utf8'))) {
					writeFileSync(join(carpeta, `fecha-${dd}-${mm}-${aaaa}.xml`), cuerpo);
					buenas++;
					conDatos ||= cuerpo.toString('utf8').trimStart().startsWith('<proyectos');
				} else console.error(`fecha ${dd}/${mm}/${aaaa}: HTTP ${r.status()}, no es una respuesta del Senado`);
			} catch (e) {
				console.error(`fecha ${dd}/${mm}/${aaaa}: ${String(e.message).split('\n')[0]}`);
			} finally { await contexto.close(); }
			await new Promise((ok) => setTimeout(ok, 3000));
		}
	} finally { await navegador.close(); }
	console.log(`${buenas} consultas descargadas en ${carpeta}${conDatos ? '' : ' (ninguna con datos)'}`);
	if (!buenas) process.exit(1);
	if (!process.argv.includes('--sin-subir')) {
		try {
			await ejecutar('rsync', ['-rt', '--include=fecha-*.xml', '--exclude=*', `${carpeta}/`, `${vps}:${destino}/`]);
		} catch (e) {
			console.error(`No se pudo copiar al VPS: ${e.message}`);
			process.exit(2);
		}
		console.log(`Copiadas a ${vps}:${destino}`);
	}
}
