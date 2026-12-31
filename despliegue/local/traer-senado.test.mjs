import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fechasPosibles, seguirBuscando } from './traer-senado.mjs';

test('trae de hoy-21 a hoy-1, en ese orden', () => {
	const f = fechasPosibles(new Date('2026-12-30T12:00:00Z'));
	assert.deepEqual([f.length, f[0], f[7], f.at(-1)], [21, ['09', '12', 2026], ['16', '12', 2026], ['29', '12', 2026]]);
});

test('después de 8 fechas solo sigue si el Senado contestó sin datos', () => {
	assert.equal(seguirBuscando(7, 7, true), true);
	assert.equal(seguirBuscando(8, 8, true), false);
	assert.equal(seguirBuscando(8, 8, false), true);
	assert.equal(seguirBuscando(8, 0, false), false);
});
