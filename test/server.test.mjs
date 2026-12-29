import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { startFakeSpotify, track } from './fake-spotify.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
let child; let dir; let fake; let port;

// Um osu!lazer de mentira, com um arquivo por música.
async function writeLazer(base, titles) {
  await mkdir(path.join(base, 'files', 'a', 'ab'), { recursive: true });
  await writeFile(path.join(base, 'client.realm'), '');
  await Promise.all(titles.map((title, n) => writeFile(
    path.join(base, 'files', 'a', 'ab', `ab${n}`),
    `osu file format v14\n\n[General]\nMode: 0\n[Metadata]\nTitle:${title}\nArtist:Camellia\nBeatmapSetID:${n + 1}\n[HitObjects]\n1,1,0,1,0\n1,1,200000,1,0\n`,
  )));
}

before(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'servidor-'));
  await writeLazer(path.join(dir, 'osu'), ['Exit This Earths Atomosphere', 'Ghost']);
  // A primeira existe no Spotify; a segunda, não.
  fake = await startFakeSpotify({ searchTracks: (q) => (q.startsWith('Exit') ? [track('t1', 'Exit This Earths Atomosphere', ['Camellia'], 200)] : []) });
  child = spawn(process.execPath, ['server.mjs'], {
    cwd: ROOT,
    env: { ...process.env, APPDATA: dir, OSU_PLAYLIST_DATA: path.join(dir, 'dados'), PORT: '18890', SPOTIFY_ACCOUNTS_URL: fake.url, SPOTIFY_API_URL: `${fake.url}/v1` },
  });
  let out = '';
  port = await new Promise((resolve, reject) => {
    child.stdout.on('data', (chunk) => {
      out += chunk;
      const found = out.match(/127\.0\.0\.1:(\d+)/);
      if (found) resolve(Number(found[1]));
    });
    child.once('exit', () => reject(new Error(`o servidor fechou: ${out}`)));
  });
});
after(async () => {
  child.kill();
  await fake.close();
  await rm(dir, { recursive: true, force: true });
});

// http puro, porque o fetch normaliza caminhos como /../ e não deixa trocar o Host.
const request = (method, pathname, headers = {}, body = '') => new Promise((resolve, reject) => {
  const req = http.request({ port, host: '127.0.0.1', method, path: pathname, headers: { Host: `127.0.0.1:${port}`, ...headers } }, (res) => {
    let text = '';
    res.on('data', (c) => { text += c; });
    res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text }));
  });
  req.on('error', reject);
  req.end(body);
});

const JSON_TYPE = { 'Content-Type': 'application/json' };
async function api(method, pathname, body) {
  const headers = body ? { ...JSON_TYPE, Origin: `http://127.0.0.1:${port}` } : {};
  const res = await request(method, pathname, headers, body && JSON.stringify(body));
  assert.equal(res.status, 200, res.text);
  return JSON.parse(res.text);
}
async function until(read, ready) {
  for (;;) {
    const value = await read();
    if (ready(value)) return value;
    await new Promise((resolve) => { setTimeout(resolve, 20); });
  }
}

test('entrega a página e todos os arquivos que ela pede', async () => {
  const page = await request('GET', '/');
  assert.equal(page.status, 200);
  assert.match(page.headers['content-type'], /text\/html/);
  const files = [...page.text.matchAll(/(?:src|href)="(\/[^"]+\.\w+)"/g)].map((m) => m[1]);
  assert.ok(files.length >= 2, 'a página deveria pedir script e estilo');
  for (const file of files) assert.equal((await request('GET', file)).status, 200, file);
});

test('não entrega nada fora da pasta public', async () => {
  for (const p of ['/../package.json', '/..%2fpackage.json', '/assets/../../server.mjs', '/data/config.json', '/server.mjs', '/assets/', '/nada.js']) {
    assert.equal((await request('GET', p)).status, 404, p);
  }
});

test('recusa pedidos de outros sites e leva localhost para 127.0.0.1', async () => {
  assert.equal((await request('GET', '/api/state', { Host: 'malvado.com' })).status, 403);
  assert.equal((await request('POST', '/api/logout', { ...JSON_TYPE, Origin: 'https://malvado.com' }, '{}')).status, 403);
  assert.equal((await request('POST', '/api/logout', JSON_TYPE, '{}')).status, 403);
  assert.equal((await request('POST', '/api/logout', { ...JSON_TYPE, Origin: `http://127.0.0.1:${port}` }, '{}')).status, 200);
  const moved = await request('GET', '/', { Host: `localhost:${port}` });
  assert.equal(moved.status, 302);
  assert.equal(moved.headers.location, `http://127.0.0.1:${port}/`);
});

test('dos mapas à playlist, respeitando o limite e sem repetir buscas', async () => {
  await api('POST', '/api/client-id', { clientId: 'a'.repeat(32) });
  await fetch(`http://127.0.0.1:${port}/login`);
  assert.equal((await api('GET', '/api/state')).connected, true);

  await api('POST', '/api/library', { stable: false, lazer: true });
  const { library } = await until(() => api('GET', '/api/state'), (s) => s.library.status !== 'loading');
  assert.equal(library.status, 'ready', library.error);

  const before = await api('POST', '/api/songs', { order: 'artist' });
  assert.deepEqual(before.map((s) => [s.title, s.modes, s.match]), [['Exit This Earths Atomosphere', ['osu'], undefined], ['Ghost', ['osu'], undefined]]);

  // O Spotify limita a conta: a ferramenta guarda o horário e nem tenta antes dele.
  const job = () => until(() => api('GET', '/api/job?from=0'), (j) => j.status !== 'running');
  const limit = { status: 429, headers: { 'Retry-After': '7200' }, error: { reason: 'QUOTA_EXCEEDED' } };
  fake.failNext.push(limit, limit);
  await api('POST', '/api/match', {});
  assert.equal((await job()).status, 'quota');
  const { searchesBackAt } = await api('GET', '/api/state');
  assert.ok(Math.abs(searchesBackAt - Date.now() - 7_200_000) < 10_000);
  const refused = await request('POST', '/api/match', { ...JSON_TYPE, Origin: `http://127.0.0.1:${port}` }, '{}');
  assert.match(JSON.parse(refused.text).error, /limited requests/);
  assert.equal(fake.searches.length, 0);
  assert.equal((await api('POST', '/api/logout', {})).searchesBackAt, 0);
  await fetch(`http://127.0.0.1:${port}/login`);

  assert.equal((await api('POST', '/api/match', {})).total, 2);
  const done = await job();
  // Duas primeiras buscas e, só no fim, a segunda da que não apareceu.
  assert.deepEqual([done.status, done.second, done.done, done.total, done.results.length], ['done', true, 1, 1, 3]);
  assert.deepEqual([...fake.searches.slice(0, 2)].sort(), ['Exit This Earths Atomosphere Camellia', 'Ghost Camellia']);
  assert.deepEqual(fake.searches.slice(2), ['Ghost']);
  const found = await api('POST', '/api/songs', { order: 'artist' });
  assert.deepEqual(found.map((s) => s.match.level), ['sure', 'none']);

  const spent = fake.searches.length;
  assert.equal((await api('POST', '/api/match', {})).total, 0);
  assert.equal((await job()).status, 'done');
  assert.equal(fake.searches.length, spent);

  const saved = await api('POST', '/api/playlist', { name: 'Teste', isPublic: false, playlistId: '', uris: [found[0].match.track.uri] });
  assert.deepEqual([saved.name, saved.added, saved.already], ['Teste', 1, 0]);
  assert.deepEqual(fake.playlists.get(saved.id).uris, ['spotify:track:t1']);
  const again = await api('POST', '/api/playlist', { playlistId: saved.id, uris: ['spotify:track:t1'] });
  assert.deepEqual([again.added, again.already], [0, 1]);

  // Descrição e capa: ao criar e depois.
  const jpeg = `/9j/${'A'.repeat(400)}`;
  const uris = ['spotify:track:t1'];
  const styled = await api('POST', '/api/playlist', { name: 'Capa', uris, description: ' uma\nlinha ', cover: `data:image/jpeg;base64,${jpeg}` });
  const { description, cover } = fake.playlists.get(styled.id);
  assert.deepEqual([description, cover, styled.coverError], ['uma linha', jpeg, '']);
  await api('POST', '/api/playlist/details', { playlistId: styled.id, name: 'Outro', description: "it's R&B" });
  const details = await api('GET', `/api/playlist?id=${styled.id}`);
  assert.deepEqual([details.name, details.description, details.image.endsWith(jpeg)], ['Outro', "it's R&B", true]);
  assert.equal((await api('GET', '/api/state')).playlists.find((p) => p.id === styled.id).name, 'Outro');

  const origin = { ...JSON_TYPE, Origin: `http://127.0.0.1:${port}` };
  const total = fake.playlists.size;
  for (const bad of ['data:image/png;base64,iVBORw0KGgo=', `/9j/${'A'.repeat(300_000)}`]) {
    assert.equal((await request('POST', '/api/playlist', origin, JSON.stringify({ name: 'Ruim', uris, cover: bad }))).status, 400);
  }
  assert.equal((await request('POST', '/api/playlist/details', origin, JSON.stringify({ playlistId: 'alheia', name: 'x' }))).status, 400);
  assert.equal(fake.playlists.size, total);
});
