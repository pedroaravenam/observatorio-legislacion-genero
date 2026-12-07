import test from 'node:test';
import assert from 'node:assert/strict';
import { archivoPara } from './servidor.mjs';

test('traduce las consultas del Senado a nombres de archivo', () => {
	assert.equal(archivoPara('/wspublico/tramitacion.php?fecha=16/11/2026'), 'fecha-16-11-2026.xml');
	assert.equal(archivoPara('/wspublico/tramitacion.php?fecha=16%2F11%2F2026'), 'fecha-16-11-2026.xml');
	assert.equal(archivoPara('/wspublico/tramitacion.php?boletin=18913'), 'boletin-18913.xml');
});
test('rechaza lo que no es una consulta válida', () => {
	assert.equal(archivoPara('/otra'), null);
	assert.equal(archivoPara('/wspublico/tramitacion.php?boletin=../../etc/passwd'), null);
	assert.equal(archivoPara('/wspublico/tramitacion.php?fecha=1/1/26'), null);
});
