// Servidor local da ferramenta. Atende só este computador (127.0.0.1).
import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sendAudio } from './src/audio.mjs';
import { readBeats } from './src/beats.mjs';
import { findInstalls, loadLibrary } from './src/library.mjs';
import { matchNext, matchSaved } from './src/match.mjs';
import { selectSongs } from './src/songs.mjs';
import { quotaError, Spotify, SpotifyError } from './src/spotify.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DATA = process.env.OSU_PLAYLIST_DATA ?? path.join(ROOT, 'data');
const FIRST_PORT = Number(process.env.PORT) || 8888;
const REGISTERED_REDIRECT = 'http://127.0.0.1:8888/callback';
const WORKERS = 3;
const MAX_COVER = 256_000; // limite do Spotify, já em base64

const FILE_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.md': 'text/plain; charset=utf-8',
};

const spotify = new Spotify(DATA);
const configFile = path.join(DATA, 'config.json');
let config = { clientId: '', playlists: [], searchesBackAt: 0 };
let installs = { stable: '', lazer: '' };
let library = { status: 'idle', beatmaps: [], collections: [], progress: null, error: '' };
let job = null;
const matches = new Map(); // resultados desta sessão, por id da música
const songFiles = new Map(); // id da música -> { audio, osu, previewOsu }
let port = FIRST_PORT;

const saveConfig = () => writeFile(configFile, JSON.stringify(config, null, 2));

class BadRequest extends Error {}

// ---- biblioteca ----

async function startLibrary({ stable, lazer }) {
  if (library.status === 'loading') throw new BadRequest('Your maps are already being read.');
  if (job?.status === 'running') throw new BadRequest('Stop the search before reading your maps again.');
  const sources = { stable: stable ? installs.stable : '', lazer: lazer ? installs.lazer : '' };
  if (!sources.stable && !sources.lazer) throw new BadRequest('Choose at least one osu! version.');
  // As coleções ficam até a leitura acabar, para a página não encolher e voltar.
  library = { status: 'loading', beatmaps: [], collections: library.collections, progress: null, error: '' };
  job = null;
  try {
    const loaded = await loadLibrary(sources, DATA, (done, total) => { library.progress = { done, total }; });
    library = { status: 'ready', progress: null, error: '', ...loaded };
  } catch (err) {
    library = { ...library, status: 'error', error: err.message };
  }
}

// ---- busca das músicas ----

// O que já foi buscado antes, nesta sessão ou em outra, não gasta a cota de novo.
function knownMatch(song) {
  if (!matches.has(song.id)) {
    const saved = matchSaved(song, (q) => spotify.savedSearch(q));
    if (saved) matches.set(song.id, saved);
  }
  return matches.get(song.id);
}

function startJob(filters) {
  if (job?.status === 'running') throw new BadRequest('A search is already running.');
  if (!spotify.connected) throw new SpotifyError('Connect to Spotify first.', { kind: 'auth' });
  if (config.searchesBackAt > Date.now()) throw quotaError(config.searchesBackAt);
  const songs = selectSongs(library.beatmaps, filters);
  if (!songs.length) throw new BadRequest('No songs match the filters.');
  const fresh = songs.filter((song) => !knownMatch(song));
  const retries = songs.filter((song) => knownMatch(song)?.retry);
  job = { id: Date.now(), status: 'running', second: false, total: 0, done: 0, results: [], error: '', kind: '' };
  runJob(job, fresh, retries);
}

// A cota do Spotify é curta e a segunda busca quase nunca muda o resultado. Por isso todas as
// músicas passam pela primeira antes, e as segundas ficam para o fim.
async function runJob(current, fresh, retries) {
  await searchAll(current, fresh);
  if (current.status !== 'running') return;
  const again = [...retries, ...fresh].filter((song) => matches.get(song.id).retry);
  // As não encontradas são as que mais ganham com a segunda.
  const missed = (song) => matches.get(song.id).level === 'none';
  current.second = true;
  await searchAll(current, [...again.filter(missed), ...again.filter((song) => !missed(song))]);
  if (current.status === 'running') current.status = 'done';
}

async function searchAll(current, songs) {
  current.total = songs.length;
  current.done = 0;
  let next = 0;
  const worker = async () => {
    while (current.status === 'running' && next < songs.length) {
      const song = songs[next++];
      try {
        const result = await matchNext(song, (q) => spotify.search(q), (q) => spotify.savedSearch(q));
        matches.set(song.id, result);
        current.results.push({ id: song.id, ...result });
        current.done++;
      } catch (err) {
        if (current.status !== 'running') return;
        current.status = err.kind === 'quota' ? 'quota' : 'error';
        current.error = err.message;
        current.kind = err.kind ?? 'error';
        if (!(err instanceof SpotifyError)) console.error(err);
        if (err.kind === 'quota') {
          // Guardado em disco, para valer também depois de fechar a ferramenta.
          config.searchesBackAt = err.retryAt;
          await saveConfig();
        }
      }
    }
  };
  await Promise.all(Array.from({ length: WORKERS }, worker));
}

// ---- playlist ----

const cleanName = (name) => {
  const title = String(name ?? '').trim().slice(0, 100);
  if (!title) throw new BadRequest('Give the playlist a name.');
  return title;
};
// O Spotify não aceita quebra de linha na descrição.
const cleanDescription = (text) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, 300);

function cleanCover(cover) {
  if (!cover) return '';
  const jpeg = String(cover).replace(/^data:image\/jpeg;base64,/, '');
  if (!/^\/9j\/[A-Za-z0-9+/]+=*$/.test(jpeg)) throw new BadRequest('The cover must be a JPEG image.');
  if (jpeg.length > MAX_COVER) throw new BadRequest('The cover image is too large.');
  if (!spotify.canSetCover) throw new BadRequest('Allow covers on Spotify first.');
  return jpeg;
}

function ownPlaylist(id) {
  const entry = config.playlists.find((p) => p.id === id);
  if (!entry) throw new BadRequest('Playlist not found.');
  return entry;
}

// Só o que veio no pedido é alterado.
async function changePlaylist({ playlistId, name, description, cover }) {
  const entry = ownPlaylist(playlistId);
  const jpeg = cleanCover(cover);
  const details = {
    ...(name !== undefined && { name: cleanName(name) }),
    ...(description !== undefined && { description: cleanDescription(description) }),
  };
  if (Object.keys(details).length) {
    await spotify.changePlaylist(entry.id, details);
    if (details.name) {
      entry.name = details.name;
      await saveConfig();
    }
  }
  if (jpeg) await spotify.setCover(entry.id, jpeg);
  return details;
}

// Capa de um mapa. Passa por aqui porque o osu! não deixa a página ler a imagem para recortar.
async function mapCover(setId) {
  if (!/^\d{1,10}$/.test(setId ?? '')) return null;
  const res = await fetch(`https://assets.ppy.sh/beatmaps/${setId}/covers/fullsize.jpg`, { signal: AbortSignal.timeout(20_000) }).catch(() => null);
  return res?.ok && res.headers.get('content-type')?.startsWith('image/') ? Buffer.from(await res.arrayBuffer()) : null;
}

async function savePlaylist({ name, isPublic, uris, playlistId, description = 'Songs from my osu! maps', cover }) {
  const wanted = [...new Set(uris)].filter((u) => /^spotify:track:[A-Za-z0-9]+$/.test(u));
  if (!wanted.length) throw new BadRequest('No tracks selected.');

  const jpeg = playlistId ? '' : cleanCover(cover);
  let entry;
  let missing = wanted;
  if (playlistId) {
    entry = ownPlaylist(playlistId);
    const existing = await spotify.playlistUris(entry.id);
    missing = wanted.filter((u) => !existing.has(u));
  } else {
    const title = cleanName(name);
    const created = await spotify.createPlaylist({ name: title, isPublic: Boolean(isPublic), description: cleanDescription(description) });
    entry = { id: created.id, name: title, url: created.external_urls?.spotify ?? `https://open.spotify.com/playlist/${created.id}` };
    // Guarda antes de adicionar: se algo falhar no meio, dá para completar depois.
    config.playlists.unshift(entry);
    await saveConfig();
  }

  let added = 0;
  try {
    await spotify.addToPlaylist(entry.id, missing, (n) => { added = n; });
  } catch (err) {
    err.message = `${err.message} ${added} of ${missing.length} tracks were added to "${entry.name}". To finish, choose that playlist in the list and save again.`;
    throw err;
  }
  // A capa vai por último: se falhar, a playlist já está completa.
  let coverError = '';
  if (jpeg) await spotify.setCover(entry.id, jpeg).catch((err) => { coverError = err.message; });
  return { ...entry, added, already: wanted.length - missing.length, coverError };
}

// ---- rotas ----

function state() {
  return {
    clientId: config.clientId,
    connected: spotify.connected,
    canSetCover: spotify.canSetCover,
    user: spotify.token?.user ?? '',
    photo: spotify.token?.photo ?? '',
    profileUrl: spotify.token?.profileUrl ?? '',
    redirectUri: REGISTERED_REDIRECT,
    installs,
    playlists: config.playlists,
    searchesBackAt: config.searchesBackAt,
    library: {
      status: library.status,
      progress: library.progress,
      error: library.error,
      collections: library.collections,
      beatmaps: library.beatmaps.length,
    },
    job: job && { id: job.id, status: job.status },
  };
}

const routes = {
  'GET /api/state': () => state(),

  'POST /api/client-id': async ({ clientId }) => {
    const id = String(clientId ?? '').trim();
    if (!/^[0-9a-f]{32}$/i.test(id)) throw new BadRequest('The Client ID has 32 letters and numbers. Copy it again from the Spotify dashboard.');
    if (id !== config.clientId) config.searchesBackAt = 0;
    config.clientId = id;
    await saveConfig();
    await spotify.setClientId(id);
    return state();
  },

  'POST /api/logout': async () => {
    await spotify.logout();
    // O limite é da conta, e a próxima pode ser outra.
    config.searchesBackAt = 0;
    await saveConfig();
    return state();
  },

  'POST /api/library': async (body) => {
    const loading = startLibrary(body);
    // Erros de validação aparecem na hora; a leitura continua em segundo plano.
    await Promise.race([loading, new Promise((r) => { setTimeout(r, 50); })]);
    return state();
  },

  'POST /api/songs': (filters) => selectSongs(library.beatmaps, filters).map(({ audioFile, osuFile, previewOsuFile, ...song }) => {
    songFiles.set(song.id, { audio: audioFile, osu: osuFile, previewOsu: previewOsuFile });
    return { ...song, hasAudio: Boolean(audioFile), match: knownMatch(song) };
  }),

  'GET /api/beats': (_, query) => {
    const files = songFiles.get(query.get('id'));
    const preview = query.get('preview') === '1';
    return readBeats(preview ? files?.previewOsu : files?.osu, preview);
  },

  'POST /api/match': (filters) => {
    startJob(filters);
    return { id: job.id, total: job.total };
  },

  'GET /api/job': (_, query) => {
    if (!job) return { status: 'none', results: [] };
    const from = Math.max(0, Number(query.get('from')) || 0);
    const { results, ...rest } = job;
    return { ...rest, results: results.slice(from), next: results.length };
  },

  'POST /api/job/stop': () => {
    if (job?.status === 'running') job.status = 'stopped';
    return {};
  },

  'POST /api/playlist': (body) => savePlaylist(body),
  'GET /api/playlist': (_, query) => spotify.playlistDetails(ownPlaylist(query.get('id')).id),
  'POST /api/playlist/details': (body) => changePlaylist(body),
};

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 5_000_000) throw new BadRequest('Request too large.');
    chunks.push(chunk);
  }
  if (!size) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new BadRequest('Invalid request.');
  }
}

// Arquivos da interface: só nomes simples dentro de public, com extensão conhecida.
async function publicFile(pathname) {
  const name = pathname === '/' ? 'index.html' : pathname.slice(1);
  const type = FILE_TYPES[path.extname(name)];
  if (!type || !/^(assets\/)?[\w-][\w.-]*$/.test(name)) return null;
  try {
    return { type, body: await readFile(path.join(ROOT, 'public', name)) };
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

async function handle(req, res) {
  const origin = `http://127.0.0.1:${port}`;
  const send = (status, body, type = 'application/json; charset=utf-8', headers = {}) => {
    res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', ...headers });
    res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
  };

  // "localhost" é este mesmo computador, mas o login do Spotify só aceita 127.0.0.1.
  if (req.method === 'GET' && req.headers.host === `localhost:${port}`) {
    return send(302, '', 'text/plain', { Location: `${origin}/` });
  }
  // Outros sites abertos no navegador não podem usar esta API.
  if (req.headers.host !== `127.0.0.1:${port}`) return send(403, { error: `Open it at ${origin}` });
  if (req.method === 'POST' && (req.headers.origin !== origin || !req.headers['content-type']?.startsWith('application/json'))) {
    return send(403, { error: 'Origin not allowed.' });
  }

  const url = new URL(req.url, origin);
  try {
    if (req.method === 'GET' && url.pathname === '/login') {
      if (!config.clientId) return send(302, '', 'text/plain', { Location: '/' });
      return send(302, '', 'text/plain', { Location: spotify.loginUrl(`${origin}/callback`) });
    }
    if (req.method === 'GET' && url.pathname === '/callback') {
      try {
        await spotify.finishLogin(url.searchParams);
        return send(302, '', 'text/plain', { Location: '/' });
      } catch (err) {
        return send(302, '', 'text/plain', { Location: `/?error=${encodeURIComponent(err.message)}` });
      }
    }
    if (req.method === 'GET' && url.pathname === '/api/audio') {
      const file = songFiles.get(url.searchParams.get('id'))?.audio;
      if (file && await sendAudio(req, res, file)) return undefined;
      return send(404, { error: 'Audio not found.' });
    }
    if (req.method === 'GET' && url.pathname === '/api/cover') {
      const image = await mapCover(url.searchParams.get('set'));
      return image ? send(200, image, 'image/jpeg', { 'X-Content-Type-Options': 'nosniff' }) : send(404, { error: 'Could not load the background of this map.' });
    }
    const route = routes[`${req.method} ${url.pathname}`];
    if (!route) {
      const file = req.method === 'GET' ? await publicFile(url.pathname) : null;
      return file ? send(200, file.body, file.type) : send(404, { error: 'Page not found.' });
    }
    return send(200, await route(req.method === 'POST' ? await readBody(req) : null, url.searchParams));
  } catch (err) {
    if (err instanceof BadRequest) return send(400, { error: err.message });
    if (err instanceof SpotifyError) return send(502, { error: err.message, kind: err.kind });
    console.error(err);
    return send(500, { error: `Unexpected error: ${err.message}` });
  }
}

function listen(server) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => {
      server.off('error', reject);
      resolve();
    });
  });
}

await mkdir(DATA, { recursive: true });
try {
  config = { ...config, ...JSON.parse(await readFile(configFile, 'utf8')) };
} catch { /* primeira vez */ }
await spotify.load(config.clientId);
if (spotify.connected) {
  // Nome e foto podem ter mudado. Sem internet, ficam os últimos salvos.
  const profile = spotify.loadProfile().catch(() => {});
  // Quem entrou em uma versão sem foto ou link do perfil espera um pouco, só até eles serem salvos.
  if (spotify.token.photo === undefined || spotify.token.profileUrl === undefined) await Promise.race([profile, new Promise((r) => { setTimeout(r, 3000); })]);
}
installs = await findInstalls();

const server = http.createServer(handle);
for (;;) {
  try {
    await listen(server);
    break;
  } catch (err) {
    // O login PKCE aceita qualquer porta em 127.0.0.1, então basta tentar a próxima.
    if (err.code !== 'EADDRINUSE' || port >= FIRST_PORT + 20) throw err;
    port++;
  }
}

const address = `http://127.0.0.1:${port}`;
console.log(`osu! to Spotify is open at ${address}`);
console.log('Keep this window open while you use it. Press Ctrl+C to quit.');
if (process.argv.includes('--open') && process.platform === 'win32') {
  execFile('cmd', ['/c', 'start', '', address]);
}
