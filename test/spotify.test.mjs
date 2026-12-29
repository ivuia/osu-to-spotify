import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { startFakeSpotify, track } from './fake-spotify.mjs';

let fake; let dir; let Spotify; let spotify;
const CLIENT = 'a'.repeat(32);

before(async () => {
  fake = await startFakeSpotify({ searchTracks: (q) => [track('1', q, ['X'], 100)] });
  process.env.SPOTIFY_ACCOUNTS_URL = fake.url;
  process.env.SPOTIFY_API_URL = `${fake.url}/v1`;
  ({ Spotify } = await import('../src/spotify.mjs'));
  dir = await mkdtemp(path.join(tmpdir(), 'spotify-'));
  spotify = new Spotify(dir);
  spotify.gapMs = 1;
  await spotify.load(CLIENT);
  const res = await fetch(spotify.loginUrl('http://127.0.0.1:8888/callback'), { redirect: 'manual' });
  await spotify.finishLogin(new URL(res.headers.get('location')).searchParams);
});
after(async () => { await fake.close(); await rm(dir, { recursive: true, force: true }); });

test('login PKCE funciona e recusa state trocado', async () => {
  assert.equal(spotify.connected, true);
  assert.deepEqual([spotify.token.user, spotify.token.photo, spotify.token.profileUrl], ['Conta de teste', 'foto-64', 'https://open.spotify.com/user/teste']);
  spotify.loginUrl('http://127.0.0.1:8888/callback');
  await assert.rejects(spotify.finishLogin(new URLSearchParams({ code: 'x', state: 'errado' })), /does not match/);
});

test('busca fica em cache, inclusive depois de reabrir', async () => {
  await spotify.search('abc');
  await spotify.search('abc');
  assert.equal(fake.searches.filter((q) => q === 'abc').length, 1);
  const again = new Spotify(dir);
  await again.load(CLIENT);
  assert.equal(again.connected, true);
  assert.equal((await again.search('abc'))[0].name, 'abc');
  assert.equal(fake.searches.filter((q) => q === 'abc').length, 1);
});

test('renova o token uma vez só, mesmo com pedidos simultâneos', async () => {
  fake.validTokens.clear();
  const before = fake.refreshes;
  await Promise.all(['r1', 'r2', 'r3'].map((q) => spotify.search(q)));
  assert.equal(fake.refreshes, before + 1);
});

test('espera no limite de ritmo e para na cota', async () => {
  fake.failNext.push({ status: 429, headers: { 'Retry-After': '1' } });
  const start = Date.now();
  await spotify.search('ritmo');
  assert.ok(Date.now() - start >= 900);
  fake.failNext.push({ status: 429, headers: { 'Retry-After': '3600' }, error: { reason: 'QUOTA_EXCEEDED' } });
  await assert.rejects(spotify.search('cota'), (e) => e.kind === 'quota' && e.retryAt > Date.now() + 3_500_000);
});

test('cria playlist, adiciona em blocos de 100 e lista o que já tem', async () => {
  const { id } = await spotify.createPlaylist({ name: 'P', isPublic: false, description: '' });
  assert.equal(fake.playlists.get(id).public, false);
  const uris = Array.from({ length: 250 }, (_, i) => `spotify:track:${i}`);
  await spotify.addToPlaylist(id, uris);
  assert.deepEqual(fake.playlists.get(id).uris, uris);
  assert.equal((await spotify.playlistUris(id)).size, 250);
});

test('repete o envio da capa quando o Spotify falha', async () => {
  const { id } = await spotify.createPlaylist({ name: 'P', isPublic: false, description: '' });
  fake.failNext.push({ status: 503 });
  await spotify.setCover(id, '/9j/AAAA');
  assert.equal(fake.playlists.get(id).cover, '/9j/AAAA');
  assert.equal(spotify.canSetCover, true);
});

test('não repete a criação de playlist quando o Spotify falha', async () => {
  const count = fake.playlists.size;
  fake.failNext.push({ status: 503 });
  await assert.rejects(spotify.createPlaylist({ name: 'P', isPublic: false, description: '' }));
  assert.equal(fake.playlists.size, count);
});
