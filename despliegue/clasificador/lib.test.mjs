// Pruebas de las funciones puras del clasificador. Uso: node --test despliegue/clasificador/
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { extraerArticulado, construirEvidencia, contarLexico, esLimiteDeUso, esPaginaWeb, resumenSalidaClaude, textoRtf, fila, fragmentos, leerCsv, nivelSenal, normalizarIgualLargo, validarDecision, versionAgente } from './lib.mjs';

test('normalizar conserva el largo y quita tildes', () => {
	const t = 'Violación y Género: ¿Año nuevo?';
	const n = normalizarIgualLargo(t);
	assert.equal(n.length, t.length);
	assert.equal(n, 'violacion y genero: ¿ano nuevo?');
});

test('cuenta apariciones del léxico y calcula la densidad', () => {
	const t = 'La sala cuna es un derecho. ' + 'x '.repeat(5000) + 'Violencia contra la mujer. Violencia intrafamiliar.';
	const r = contarLexico(t);
	assert.ok(r.apariciones >= 3, `apariciones: ${r.apariciones}`);
	assert.ok(Math.abs(r.densidad - (r.apariciones / t.length) * 10_000) < 1e-9);
});

test('un texto sin léxico no tiene apariciones ni fragmentos', () => {
	const r = contarLexico('Reajusta el monto del impuesto territorial de bienes raíces.');
	assert.equal(r.apariciones, 0);
	assert.deepEqual(fragmentos('abc', r.posiciones), []);
});

test('los fragmentos salen del texto original y no se solapan', () => {
	const t = 'Inicio. ' + 'relleno '.repeat(100) + 'La igualdad de género es el objeto. ' + 'relleno '.repeat(100);
	const r = contarLexico(t);
	const f = fragmentos(t, r.posiciones, 5, 40);
	assert.ok(f.length >= 1 && f.every((x) => x.length <= 200));
	assert.ok(f.some((x) => x.includes('igualdad de género')), 'conserva tildes del original');
});

test('valida la decisión y rechaza incoherencias', () => {
	const ok = validarDecision({ decision: 'incluye', grupo: 'componente', confianza: 'media', motivo: 'Regula el postnatal parental con efecto en las madres.' });
	assert.deepEqual([ok.incluye, ok.grupo], [true, 'componente']);
	assert.throws(() => validarDecision({ decision: 'incluye', grupo: 'fuera', confianza: 'alta', motivo: 'Motivo largo suficiente.' }));
	assert.throws(() => validarDecision({ decision: 'excluye', grupo: 'fuera', confianza: 'quizás', motivo: 'Motivo largo suficiente.' }));
	assert.throws(() => validarDecision({ decision: 'excluye', grupo: 'fuera', confianza: 'alta', motivo: 'corto' }));
	assert.equal(validarDecision({ decision: 'excluye', grupo: 'fuera', confianza: 'alta', motivo: 'Menciona a las mujeres -- solo de paso en una lista.' }).motivo.includes('--'), false);
});

test('el grupo débil entra con su propia señal', () => {
	const d = validarDecision({ decision: 'incluye', grupo: 'debil', confianza: 'media', motivo: 'Relación débil: ley general de no discriminación.' });
	assert.equal(d.incluye, true);
	assert.equal(nivelSenal(d), 'A3_agente_debil');
	assert.throws(() => validarDecision({ decision: 'excluye', grupo: 'debil', confianza: 'alta', motivo: 'Motivo largo suficiente.' }));
});

test('la señal depende del grupo y los excluidos no tienen señal', () => {
	assert.equal(nivelSenal({ incluye: true, grupo: 'tema_central' }), 'A1_agente_tema_central');
	assert.equal(nivelSenal({ incluye: true, grupo: 'componente' }), 'A2_agente_componente');
	assert.equal(nivelSenal({ incluye: false, grupo: 'fuera' }), null);
});

test('reconoce los mensajes de límite de uso', () => {
	assert.ok(esLimiteDeUso("You've hit your limit · resets 3pm"));
	assert.ok(esLimiteDeUso('API Error: 429 rate_limit_error'));
	assert.ok(!esLimiteDeUso('El motivo es demasiado corto'));
});

test('lee el aviso de límite dentro de la salida JSON de claude', () => {
	const uso = { output_tokens_details: { thinking_tokens: 0 }, input_tokens: 0, output_tokens: 0, server_tool_use: { web_search_requests: 0 } };
	const salida = JSON.stringify({ duration_api_ms: 0, stop_reason: 'stop_sequence', total_cost_usd: 0, usage: uso, is_error: true, result: "You've hit your limit · resets 5am" });
	const r = resumenSalidaClaude(salida);
	assert.ok(esLimiteDeUso(r.mensaje));
	assert.equal(r.sinLlamada, true);
	const normal = resumenSalidaClaude(JSON.stringify({ duration_api_ms: 900, usage: { input_tokens: 50, output_tokens: 3 }, is_error: true, result: 'otra cosa' }));
	assert.equal(normal.sinLlamada, false);
	assert.deepEqual(resumenSalidaClaude('no es json'), { mensaje: 'no es json', sinLlamada: false });
});

test('RTF: decodifica tildes, saltos de línea y omite tablas de fuentes', () => {
	const rtf = "{\\rtf1\\ansi{\\fonttbl{\\f0 Arial;}}{\\*\\generator x;}\\pard Protecci\\'f3n de la mujer\\par Art\\'edculo \\u241?o\\par}";
	assert.equal(textoRtf(rtf).trim(), 'Protección de la mujer\nArtículo ño');
});

test('la versión cambia con el criterio', () => {
	assert.notEqual(versionAgente('a'), versionAgente('b'));
	assert.match(versionAgente('a'), /^agente-[0-9a-f]{8}$/);
});

test('la evidencia indica cuando el texto no está disponible', () => {
	const e = construirEvidencia({ boletin: '1-01', titulo: 'T', iniciativa: 'Moción', camara: 'Senado', fecha_ingreso: '2026-10-01', materias: '' }, null);
	assert.match(e, /NO DISPONIBLE/);
	assert.match(e, /\(ninguna\)/);
});

test('CSV: ida y vuelta con comas, comillas y saltos de línea', () => {
	const texto = `a,b\r\n${fila(['x,y', 'dijo "hola"'])}\r\n${fila(['uno\ndos', ''])}\r\n`;
	assert.deepEqual(leerCsv(texto), [{ a: 'x,y', b: 'dijo "hola"' }, { a: 'uno\ndos', b: '' }]);
});

test('la reevaluación incluye versiones anteriores y proyectos publicados después de decidirse, solo del agente', async () => {
	const { sqlReclasificar } = await import('./lib.mjs');
	const sql = sqlReclasificar('agente-abc123', 50);
	assert.match(sql, /c\.codificador = 'agente'/);
	assert.match(sql, /c\.version <> 'agente-abc123'/);
	assert.match(sql, /p\.estado_senado = 'Publicado' AND c\.clasificado < p\.fecha_consulta_senado/);
	assert.throws(() => sqlReclasificar("x'; DROP TABLE y;--", 5));
	assert.throws(() => sqlReclasificar('agente-abc123', '5; DROP'));
});

test('el informe de la lista v5 calcula porcentajes y deja una fila de decisión por señal', async () => {
	const { informeV5Markdown } = await import('./lib.mjs');
	const md = informeV5Markdown({
		version: 'agente-abc123', fecha: '2026-11-04',
		filas: [{ senal: 'regla/T4_cuerpo_amplio', en_v5: '200', revisados: '100', saldria: '90', saldria_alta: '60', saldria_media: '25', saldria_baja: '5', sin_texto: '8' }],
		ejemplos: [{ senal: 'regla/T4_cuerpo_amplio', boletin: '123-07', titulo: 'Título', motivo: 'Motivo' }],
		versiones: [{ version: 'agente-vieja', n: '100' }]
	});
	assert.match(md, /Parte de las revisiones se hizo con una versión anterior del criterio/);
	assert.match(md, /revisó 100 de las 200 inclusiones de la lista v5 \(50 %\)/);
	assert.match(md, /\| regla\/T4_cuerpo_amplio \| 200 \| 100 \| 90 \| 90 % \| 60 \| 25 \| 5 \| 8 \|/);
	assert.match(md, /\| regla\/T4_cuerpo_amplio \| \|/);
	assert.match(md, /\*\*123-07\*\* — Título/);
});

test('el cruce pide mitad de lo que el otro sacó y mitad de lo que dejó, y solo señales discutibles', async () => {
	const { sqlCruce } = await import('./lib.mjs');
	const sql = sqlCruce('agente-abc123', 'claude', 40);
	assert.match(sql, /r\.revisor <> 'claude'/);
	assert.equal((sql.match(/LIMIT 20/g) ?? []).length, 2);
	assert.match(sql, /r\.incluye = false/);
	assert.match(sql, /r\.incluye = true/);
	assert.match(sql, /\^\(T2\|T3\|T4\|T5\|L_\)/);
	assert.throws(() => sqlCruce('agente-abc123', "x'; DROP", 40));
	assert.throws(() => sqlCruce('agente-abc123', 'claude', 3.5));
});

test('el informe del cruce cuenta acuerdos y detalla cada desacuerdo con ambos motivos', async () => {
	const { informeCruceMarkdown } = await import('./lib.mjs');
	const caso = (b, o, s) => ({ boletin: b, titulo: `Título ${b}`, senal: 'regla/T4_cuerpo_amplio',
		original: { revisor: 'claude', incluye: o, grupo: o ? 'componente' : 'fuera', confianza: 'alta', motivo: `m-claude-${b}`, sin_texto: null },
		segundo: { revisor: 'codex', incluye: s, grupo: s ? 'componente' : 'fuera', confianza: 'media', motivo: `m-codex-${b}`, sin_texto: null } });
	const md = informeCruceMarkdown({ version: 'v', fecha: '2026-11-05', filas: [caso('1-01', false, false), caso('2-01', false, true), caso('3-01', true, true)] });
	assert.match(md, /\| claude → codex \| 3 \| 2 \(67 %\) \| 1 \| 2 \(67 %\) \|/);
	assert.match(md, /### 2-01 — Título 2-01/);
	assert.doesNotMatch(md, /### 1-01/);
	assert.match(md, /m-claude-2-01/);
	assert.match(md, /m-codex-2-01/);
});

test('aplicar la revisión v5 se hace en una transacción que se revierte si la cuenta no es la esperada', async () => {
	const { sqlAplicarV5, sqlConteoAplicarV5 } = await import('./lib.mjs');
	const manuales = [{ boletin: '154-07', grupo: 'componente', version: 'manual-2026-11-05', motivo: "Es d'ella" }];
	const sql = sqlAplicarV5({ version: 'agente-abc123', esperadas: 623, manuales });
	assert.match(sql, /^BEGIN;/);
	assert.match(sql, /COMMIT;/);
	assert.match(sql, /IF n <> 623 THEN RAISE EXCEPTION/);
	assert.match(sql, /motivo = 'Es d''ella'/);
	assert.ok(sql.indexOf("WHERE boletin = '154-07'") < sql.indexOf('WITH aplicadas'), 'las decisiones manuales van antes de las del agente');
	assert.match(sql, /c\.codificador IN \('regla', 'claude'\)/);
	assert.throws(() => sqlAplicarV5({ version: 'agente-abc123', esperadas: 0, manuales }));
	assert.throws(() => sqlAplicarV5({ version: "x'; DROP", esperadas: 5, manuales }));
	assert.throws(() => sqlAplicarV5({ version: 'agente-abc123', esperadas: 5, manuales: [{ ...manuales[0], grupo: 'otro' }] }));
	const conteo = sqlConteoAplicarV5('agente-abc123', ['154-07', "1'-07"]);
	assert.match(conteo, /NOT IN \('154-07','1''-07'\)/);
	assert.doesNotMatch(conteo, /UPDATE|DELETE|INSERT/);
});

test('solo los casos límite van a validación manual', async () => {
	const { esCasoLimite } = await import('./lib.mjs');
	assert.equal(esCasoLimite({ incluye: true, grupo: 'debil', confianza: 'media' }), true);
	assert.equal(esCasoLimite({ incluye: true, grupo: 'debil', confianza: 'alta' }), false);
	assert.equal(esCasoLimite({ incluye: true, grupo: 'componente', confianza: 'baja' }), false);
	assert.equal(esCasoLimite({ incluye: false, grupo: 'fuera', confianza: 'media' }), true);
	assert.equal(esCasoLimite({ incluye: false, grupo: 'fuera', confianza: 'alta' }), false);
});

test('encolar no pisa casos validados y rechaza boletines o versiones inválidos', async () => {
	const { sqlEncolar } = await import('./lib.mjs');
	const d = { boletin: '1-01', incluye: true, grupo: 'debil', confianza: 'media', motivo: "Objeto: d'x" };
	const sql = sqlEncolar([d, { ...d, boletin: '2-01', confianza: 'alta' }], 'agente-abc');
	assert.match(sql, /WHERE validacion_genero\.estado = 'pendiente'/);
	assert.match(sql, /'Objeto: d''x'/);
	assert.doesNotMatch(sql, /'2-01'/);
	assert.equal(sqlEncolar([{ ...d, confianza: 'alta' }], 'agente-abc'), null);
	assert.throws(() => sqlEncolar([{ ...d, boletin: "1'-01" }], 'agente-abc'));
	assert.throws(() => sqlEncolar([d], "x'; DROP"));
});

test('resolver deja la decisión como manual y exige grupo al incluir', async () => {
	const { sqlResolver } = await import('./lib.mjs');
	const sql = sqlResolver([{ boletin: '1-01', incluye: true, grupo: 'componente', razon: 'Regula la jubilación de las mujeres' }, { boletin: '2-01', incluye: false, razon: 'Es de animales' }], '2026-11-13');
	assert.match(sql, /^BEGIN;/);
	assert.match(sql, /COMMIT;/);
	assert.match(sql, /codificador = 'desarrollador'/);
	assert.match(sql, /nivel_senal = 'M_decision_manual'/);
	assert.match(sql, /incluye = false, grupo = 'fuera', nivel_senal = NULL/);
	assert.throws(() => sqlResolver([{ boletin: '1-01', incluye: true, razon: 'x' }], '2026-11-13'));
	assert.throws(() => sqlResolver([{ boletin: '1-01', incluye: false, razon: '' }], '2026-11-13'));
	assert.throws(() => sqlResolver([], '2026-11-13'));
	assert.throws(() => sqlResolver([{ boletin: '1-01', incluye: false, razon: 'x' }], "2026'; --"));
});

test('los precedentes salen de los casos validados con palabras en común', async () => {
	const { ejemplosParecidos, bloqueEjemplos } = await import('./lib.mjs');
	const val = [
		{ boletin: '1-01', titulo: 'Establece el cuidado de animales de compañía', veredicto: 'f', razon: 'Son animales, no género', validado: '2026-11-13' },
		{ boletin: '2-01', titulo: 'Rehabilita la nacionalidad chilena a una persona', veredicto: 'f', razon: 'Es un trámite personal', validado: '2026-11-13' },
		{ boletin: '3-01', titulo: 'Sala cuna para trabajadoras', veredicto: 't', grupo_veredicto: 'componente', razon: 'Cuidados', validado: '2026-11-14' }
	];
	const e = ejemplosParecidos('Modifica la ley sobre tenencia responsable de animales de compañía', val);
	assert.deepEqual(e.map((x) => x.boletin), ['1-01']);
	assert.match(bloqueEjemplos(e), /EXCLUYE\. Razón: Son animales/);
	assert.equal(bloqueEjemplos([]), '');
	assert.deepEqual(ejemplosParecidos('Otro tema distinto', val), []);
});

test('el resumen de coincidencia agrupa por mes', async () => {
	const { resumenAcuerdo } = await import('./lib.mjs');
	const r = resumenAcuerdo([
		{ agente_incluye: 't', veredicto: 't', validado: '2026-11-13' },
		{ agente_incluye: 't', veredicto: 'f', validado: '2026-11-14' },
		{ agente_incluye: 'f', veredicto: 'f', validado: '2026-12-01' }
	], 4);
	assert.deepEqual(r, { total: 3, coincide: 2, pendientes: 4, porMes: [{ mes: '2026-11', total: 2, coincide: 1 }, { mes: '2026-12', total: 1, coincide: 1 }] });
});

test('el repaso por versión empieza por lo incluido y respeta la tanda', async () => {
	const { sqlReclasificar } = await import('./lib.mjs');
	const sql = sqlReclasificar('agente-abc', 50);
	assert.match(sql, /ORDER BY c\.incluye DESC, c\.boletin LIMIT 50;/);
	assert.match(sql, /c\.codificador = 'agente'/);
});

test('la muestra al azar mezcla inclusiones y exclusiones de la lista v5 y valida el tamaño', async () => {
	const { sqlMuestraAzar } = await import('./lib.mjs');
	const sql = sqlMuestraAzar(8, 7);
	assert.match(sql, /c\.incluye AND c\.codificador IN \('regla', 'claude'\) ORDER BY random\(\) LIMIT 8/);
	assert.match(sql, /NOT c\.incluye AND c\.codificador = 'v5'.*LIMIT 7/s);
	assert.throws(() => sqlMuestraAzar(-1, 3));
	assert.throws(() => sqlMuestraAzar(300, 300));
	assert.throws(() => sqlMuestraAzar('1; DROP', 3));
});

test('sqlPrioridadV5 ordena por duda del agente y temas sensibles, y valida el máximo', async () => {
	const { sqlPrioridadV5 } = await import('./lib.mjs');
	const sql = sqlPrioridadV5(50);
	assert.match(sql, /codificador IN \('regla', 'claude'\)/);
	assert.match(sql, /<> 'alta' THEN 0/);
	assert.match(sql, /LIMIT 50;/);
	assert.throws(() => sqlPrioridadV5(-1));
	assert.throws(() => sqlPrioridadV5(1.5));
});

test('extraerArticulado toma lo que dispone el proyecto y no las citas a otras leyes', () => {
	const t = 'FUNDAMENTOS. El artículo 1° de la ley N° 20.680 establece el cuidado compartido. ARTÍCULO ÚNICO: Agrégase al artículo 19 el inciso: «Toda persona, con independencia de su sexo, orientación sexual o estado civil, tiene derecho…»';
	const a = extraerArticulado(t);
	assert.ok(a.startsWith('ARTÍCULO ÚNICO'));
	assert.ok(a.includes('con independencia de su sexo'));
	assert.ok(!a.includes('FUNDAMENTOS'));
});

test('extraerArticulado reconoce «PROYECTO DE LEY.» y devuelve vacío si no hay articulado', () => {
	assert.ok(extraerArticulado('Título: PROYECTO DE LEY QUE MODIFICA X. Antecedentes largos. PROYECTO DE LEY. Modifíquese la ley 16.618 para agregar un artículo 48 bis').startsWith('PROYECTO DE LEY. Modifíquese'));
	assert.equal(extraerArticulado('Solo fundamentos, sin parte dispositiva.'), '');
	assert.equal(extraerArticulado('x'.repeat(10) + ' Artículo 1° ' + 'y'.repeat(5000)).length, 2500);
});

test('extraerArticulado reconoce las variantes reales de los PDF del Senado', () => {
	const fund = 'PROYECTO DE LEY QUE MODIFICA EL CÓDIGO DEL TRABAJO. Fundamentos. El presente proyecto de ley tiene por objeto X. ';
	assert.ok(extraerArticulado(fund + 'P R O Y E C T O D E L E Y: “Artículo primero.- Modifícase el Código').startsWith('Artículo primero'));
	assert.ok(extraerArticulado(fund + 'PROYECTO DE LEY Artículo 1o. Objeto. La presente ley').startsWith('Artículo 1o.'));
	assert.ok(extraerArticulado(fund + 'PROYECTO DE LEY Párrafo 1: Del ámbito Artículo 1: Dos personas').startsWith('Artículo 1:'));
	assert.ok(extraerArticulado(fund + 'PROYECTO DE LEY Modifíquese el Código Penal').startsWith('PROYECTO DE LEY Modifíquese'));
	assert.ok(extraerArticulado(fund + 'PROYECTO DE LEY: 1.- Incorpora el siguiente artículo 5°').startsWith('PROYECTO DE LEY: 1.-'));
	assert.ok(extraerArticulado(fund + 'PROYECTO DE LEY: - Agréguese el siguiente inciso').startsWith('PROYECTO DE LEY: - Agréguese'));
	assert.ok(extraerArticulado(fund + 'el siguiente: Proyecto de ley Sustitúyase la letra b').startsWith('Proyecto de ley Sustitúyase'));
	assert.equal(extraerArticulado(fund + 'PROYECTO DE LEY SOBRE la materia, sin parte dispositiva.'), '');
	// Fundamentos que resumen el proyecto artículo por artículo: manda el encabezado.
	assert.ok(extraerArticulado(fund + 'Artículo 1: Dispone un plazo. Artículo 2: Dispone otro. vienen en presentar el siguiente PROYECTO DE LEY ARTÍCULO ÚNICO: Establece normas').startsWith('ARTÍCULO ÚNICO: Establece'));
});

test('construirEvidencia incluye el articulado cuando existe y lo omite si no', () => {
	const p = { boletin: '1-01', titulo: 'T', iniciativa: 'Moción', camara: 'Senado', fecha_ingreso: '2026-10-01', materias: '' };
	const base = { largo: 100, apariciones: 1, densidad: 1, inicio: 'ini', fragmentos: [] };
	assert.match(construirEvidencia(p, { ...base, articulado: 'Artículo único: dispone X' }), /Articulado[^\n]*\n«Artículo único: dispone X»/);
	assert.doesNotMatch(construirEvidencia(p, { ...base, articulado: '' }), /Articulado/);
});

test('los fragmentos reservan lugar al núcleo de género aunque otros términos llenen la lista', () => {
	const relleno = (n) => Array.from({ length: n }, () => 'el cónyuge o conviviente civil, la embarazada y la madre cumplen requisitos ' + 'x'.repeat(300)).join(' ');
	const t = relleno(40) + ' La diferencia entre hombres y mujeres en las pensiones es de 320 mil y 192 mil. ' + relleno(40);
	const f = fragmentos(t, contarLexico(t).posiciones, 6, 120);
	assert.ok(f.some((v) => v.includes('hombres y mujeres')), 'el pasaje de la brecha debe estar entre los fragmentos');
	assert.ok(f.length <= 6);
});

test('esPaginaWeb reconoce el desafío de Cloudflare y no confunde documentos', () => {
	const cf = Buffer.from('<!DOCTYPE html><html lang="en-US"><head><title>Just a moment...</title>');
	assert.equal(esPaginaWeb(cf), true);
	assert.equal(esPaginaWeb(Buffer.from('\n  <html><body>error</body></html>')), true);
	assert.equal(esPaginaWeb(Buffer.from('%PDF-1.7\n...')), false);
	assert.equal(esPaginaWeb(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1])), false);
	assert.equal(esPaginaWeb(Buffer.from('{\\rtf1\\ansi')), false);
	assert.equal(esPaginaWeb(Buffer.from('PK\x03\x04')), false);
});
