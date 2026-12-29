import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { parseRange, sendAudio } from '../src/audio.mjs';
import { selectSongs } from '../src/songs.mjs';

test('entende os trechos pedidos pelo navegador', () => {
  assert.deepEqual(parseRange('bytes=0-', 100), { start: 0, end: 99 });
  assert.deepEqual(parseRange('bytes=10-19', 100), { start: 10, end: 19 });
  assert.deepEqual(parseRange('bytes=90-500', 100), { start: 90, end: 99 });
  assert.deepEqual(parseRange('bytes=-5', 100), { start: 95, end: 99 });
  for (const bad of ['bytes=100-', 'bytes=-', 'bytes=5-2', 'bytes=0-1,3-4', 'x']) assert.equal(parseRange(bad, 100), null, bad);
});

test('entrega o áudio inteiro ou um trecho', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'audio-'));
  await writeFile(path.join(dir, 'a.mp3'), '0123456789');
  await writeFile(path.join(dir, 'senha.txt'), 'x');
  const server = http.createServer(async (req, res) => {
    if (!await sendAudio(req, res, path.join(dir, req.url.slice(1)))) { res.writeHead(404); res.end(); }
  });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  const get = (name, range) => fetch(`http://127.0.0.1:${server.address().port}/${name}`, { headers: range ? { Range: range } : {} });
  try {
    const all = await get('a.mp3');
    assert.deepEqual([all.status, await all.text()], [200, '0123456789']);
    const part = await get('a.mp3', 'bytes=2-4');
    assert.deepEqual([part.status, part.headers.get('content-range'), await part.text()], [206, 'bytes 2-4/10', '234']);
    assert.equal((await get('a.mp3', 'bytes=50-')).status, 416);
    assert.equal((await get('sumiu.mp3')).status, 404);
    assert.equal((await get('senha.txt')).status, 404);
  } finally {
    server.closeAllConnections();
    server.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test('toca a versão mais longa da música', () => {
  const map = (title, lengthMs, audioFile) => ({ artist: 'X', title, lengthMs, audioFile, mode: 'osu', game: 'stable' });
  const [song] = selectSongs([map('Song (TV Size)', 90_000, 'tv.mp3'), map('Song', 240_000, 'full.mp3'), map('Song', 250_000, undefined)]);
  assert.equal(song.audioFile, 'full.mp3');
});
