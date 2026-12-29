import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseBeats, readBeats } from '../src/beats.mjs';

const map = (version, points, preview = 5000) => `osu file format v${version}\r\n\r\n[General]\r\nPreviewTime: ${preview}\r\n[TimingPoints]\r\n${points.join('\r\n')}\r\n\r\n[HitObjects]\r\n1,300,0,1,0\r\n`;

test('lê as batidas do mapa e ignora os pontos de velocidade', () => {
  const text = map(14, ['60000,500,3,2,1,60,1,0', '120,333.33,4,2,1,60,1,0', '500,-50,4,2,1,60,0,0', '700,NaN,4,2,1,60,1,0']);
  assert.deepEqual(parseBeats(text), { previewMs: 5000, points: [[120, 333.33, 4], [60000, 500, 3]] });
});

test('trata ritmo rápido demais e mapas antigos', () => {
  assert.deepEqual(parseBeats(map(14, ['0,150,4,2,1,60,1,0'])).points, [[0, 300, 4]]);
  assert.deepEqual(parseBeats(map(3, ['100,400'])), { previewMs: 5024, points: [[124, 400, 4]] });
});

test('fica sem ritmo quando o mapa sumiu', async () => {
  assert.deepEqual(await readBeats('', false), { startMs: 0, points: [] });
  assert.deepEqual(await readBeats('nao-existe.osu', true), { startMs: 0, points: [] });
});
