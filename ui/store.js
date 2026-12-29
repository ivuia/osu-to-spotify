// Estado da página e conversa com o servidor da ferramenta.
import { useMemo, useSyncExternalStore } from 'react';

const saved = {
  read(key, fallback) {
    try { return { ...fallback, ...JSON.parse(localStorage.getItem(key)) }; } catch { return fallback; }
  },
  write(key, value) { localStorage.setItem(key, JSON.stringify(value)); },
};

export const NO_FILTERS = { played: '', modes: [], minStars: '', maxStars: '', collections: [], order: 'played', limit: '' };

let state = {
  server: null, // resposta de /api/state
  reading: true, // lendo os mapas
  games: saved.read('jogos', { stable: true, lazer: false }),
  filters: saved.read('filtros', NO_FILTERS),
  choices: saved.read('escolhas', {}), // id da música -> { on, uri } definidos pela pessoa
  songs: [],
  listId: 0, // muda quando a lista é outra, para ela voltar ao começo
  matches: new Map(), // id da música -> resultado da busca
  job: null,
  notice: null, // { tone, text }
  created: null, // playlist que acabou de ser salva
  details: {}, // id da playlist -> { name, description, image } lidos do Spotify
  picture: null, // capa aberta no cartão 3D
};

const listeners = new Set();
const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
function set(patch) {
  state = { ...state, ...patch };
  for (const fn of listeners) fn();
}
export const useStore = (key) => useSyncExternalStore(subscribe, () => state[key]);

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

async function call(method, url, body) {
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('The tool was closed. Open iniciar.bat again and reload this page.');
  }
  const json = await res.json();
  if (!res.ok) throw Object.assign(new Error(json.error), { kind: json.kind });
  return json;
}
const get = (url) => call('GET', url);
const post = (url, body = {}) => call('POST', url, body);

// Executa uma ação e mostra na página o erro, se houver.
const action = (fn) => async (...args) => {
  try {
    return await fn(...args);
  } catch (err) {
    set({ notice: { tone: 'error', text: err.message } });
    // O servidor desconecta a conta quando o Spotify recusa o acesso.
    if (err.kind === 'auth') set({ server: await get('/api/state') });
    return undefined;
  }
};

export const dismissNotice = () => set({ notice: null });

// ---- mapas ----

let latestList = 0;
async function refreshSongs() {
  const turn = ++latestList;
  const list = await post('/api/songs', state.filters);
  if (turn !== latestList) return; // já saiu um pedido com filtros mais novos
  const matches = new Map(state.matches);
  const songs = list.map(({ match, ...song }) => {
    if (match) matches.set(song.id, match);
    return song;
  });
  set({ songs, matches, listId: turn });
}

async function waitLibrary() {
  while (state.server.library.status === 'loading') {
    await wait(400);
    set({ server: await get('/api/state') });
  }
  const { status, error } = state.server.library;
  if (status === 'error') throw new Error(`Could not read your maps: ${error}`);
  await refreshSongs();
}

const readLibrary = action(async () => {
  set({ reading: true });
  try {
    set({ server: await post('/api/library', state.games) });
    await waitLibrary();
  } finally {
    set({ reading: false });
  }
});

export function setGames(games) {
  set({ games });
  saved.write('jogos', games);
  readLibrary();
}

let filterTimer;
export function setFilters(patch) {
  const filters = { ...state.filters, ...patch };
  set({ filters });
  saved.write('filtros', filters);
  clearTimeout(filterTimer);
  filterTimer = setTimeout(action(refreshSongs), 250);
}

// ---- busca no Spotify ----

let following = false;
async function followJob() {
  if (following) return;
  following = true;
  try {
    for (let from = 0; ;) {
      const { results, next, ...job } = await get(`/api/job?from=${from}`);
      from = next ?? 0;
      const matches = new Map(state.matches);
      for (const { id, ...match } of results) matches.set(id, match);
      set({ job, matches });
      if (job.status !== 'running') break;
      await wait(500);
    }
    // O topo da página mostra o horário em que as buscas voltam.
    if (state.job.status === 'quota') set({ server: await get('/api/state') });
    if (state.job.status === 'error') throw Object.assign(new Error(state.job.error), { kind: state.job.kind });
  } catch (err) {
    set({ job: null });
    throw err;
  } finally {
    following = false;
  }
}

export const search = action(async () => {
  set({ notice: null });
  await post('/api/match', state.filters);
  await followJob();
});
export const stopSearch = action(() => post('/api/job/stop'));

// ---- escolhas ----

function saveChoices(choices) {
  set({ choices });
  saved.write('escolhas', choices);
}
// A segunda busca pode trocar as opções. Por isso a faixa marcada antes dela é guardada inteira.
const pin = (track) => ({ on: true, uri: track.uri, track });
export function toggleSongs(ids, on) {
  const choices = { ...state.choices };
  for (const id of ids) {
    const match = state.matches.get(id);
    choices[id] = on && match?.retry ? pin(resolve(match, choices[id]).track) : { ...choices[id], on };
  }
  saveChoices(choices);
}
export const toggleSong = (id, on) => toggleSongs([id], on);
export const pickTrack = (id, track) => saveChoices({ ...state.choices, [id]: pin(track) });

// Junta o resultado da busca com o que a pessoa escolheu.
export function resolve(match, choice) {
  if (!match) return { level: 'pending', track: null, options: [], on: false };
  const options = [match.track, ...match.others].filter(Boolean);
  let picked = choice?.uri && options.find((t) => t.uri === choice.uri);
  if (!picked && choice?.track) {
    picked = choice.track;
    options.unshift(picked);
  }
  const track = picked || match.track;
  return {
    level: match.level,
    doubt: track === match.track ? match.doubt : undefined,
    retry: match.retry,
    track,
    options,
    on: Boolean(track) && (choice?.on ?? match.level === 'sure'),
  };
}

// Totais da lista atual e as faixas que vão para a playlist, sem repetição.
export function useSummary() {
  const songs = useStore('songs');
  const matches = useStore('matches');
  const choices = useStore('choices');
  return useMemo(() => {
    const count = { all: songs.length, sure: 0, maybe: 0, none: 0, pending: 0, retry: 0 };
    const tracks = new Map();
    let toReview = 0;
    for (const song of songs) {
      const r = resolve(matches.get(song.id), choices[song.id]);
      count[r.level]++;
      if (r.retry) count.retry++;
      if (r.on) tracks.set(r.track.uri, r.track);
      else if (r.level === 'maybe') toReview++;
    }
    return { count, toReview, tracks: [...tracks.values()] };
  }, [songs, matches, choices]);
}

// ---- conta e playlist ----

export const connect = () => { window.location.href = '/login'; };
export const saveClientId = action(async (clientId) => {
  set({ notice: null, server: await post('/api/client-id', { clientId }) });
  connect();
});
export const logout = action(async () => set({ server: await post('/api/logout') }));

export const savePlaylist = action(async ({ name, isPublic, description, cover, playlistId }, tracks) => {
  set({ notice: null });
  try {
    const result = await post('/api/playlist', { playlistId, ...(!playlistId && { name, isPublic, description, cover }), uris: tracks.map((t) => t.uri) });
    set({ created: { ...result, isNew: !playlistId, tracks, cover: playlistId ? state.details[playlistId]?.image : cover } });
  } finally {
    set({ server: await get('/api/state') });
  }
});
const setDetails = (id, patch) => set({ details: { ...state.details, [id]: { ...state.details[id], ...patch } } });

// Estas duas deixam o erro com quem chamou: a janela aberta cobriria o aviso da página.
export const loadDetails = async (id) => setDetails(id, await get(`/api/playlist?id=${id}`));
export async function changePlaylist(id, { cover, ...text }) {
  await post('/api/playlist/details', { playlistId: id, ...text, cover });
  setDetails(id, { ...text, ...(cover && { image: cover }) });
  set({ server: await get('/api/state') });
}
export const closeCreated = () => set({ created: null });

export const openPicture = (picture, from) => set({ picture: { ...picture, from } });
export const closePicture = () => set({ picture: null });

// ---- abertura ----

export const start = action(async () => {
  const failure = new URLSearchParams(window.location.search).get('error');
  if (failure) {
    set({ notice: { tone: 'error', text: failure } });
    window.history.replaceState(null, '', '/');
  }
  const server = await get('/api/state');
  const { installs } = server;
  const games = { stable: state.games.stable && Boolean(installs.stable), lazer: state.games.lazer && Boolean(installs.lazer) };
  if (!games.stable && !games.lazer) games[installs.stable ? 'stable' : 'lazer'] = true;
  set({ server, games });

  if (!installs.stable && !installs.lazer) {
    set({ reading: false });
    return;
  }
  const searching = server.job?.status === 'running';
  if (searching || server.library.status === 'loading') {
    // Outra aba, ou esta antes de recarregar, já começou: só acompanha.
    try {
      await waitLibrary();
    } finally {
      set({ reading: false });
    }
    if (searching) await followJob();
  } else {
    // Recarregar a página lê os mapas de novo, para pegar os baixados há pouco.
    await readLibrary();
  }
});
