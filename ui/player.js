// Toca as músicas dos mapas: o arquivo do osu! neste computador ou, sem ele, a prévia do site.
import { useSyncExternalStore } from 'react';

const audio = new Audio();
const savedVolume = Number(localStorage.getItem('volume') ?? 0.5);
audio.volume = savedVolume >= 0 && savedVolume <= 1 ? savedVolume : 0.5;

let list = []; // o que está à vista na página
let state = {
  song: null,
  preview: false, // só a prévia de 10 segundos do osu!
  playing: false,
  time: 0,
  duration: 0,
  volume: audio.volume,
  shuffle: false,
  repeat: 'off', // 'off' | 'all' | 'one'
  failed: false,
  beats: null, // { startMs, points } do mapa; null enquanto carrega
};
let queue = []; // a ordem em que toca; `list` na hora do play, embaralhada ou não
let original = [];

const listeners = new Set();
const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
function set(patch) {
  state = { ...state, ...patch };
  for (const fn of listeners) fn();
}
export const usePlayer = (select) => useSyncExternalStore(subscribe, () => select(state));

export const canPlay = (song) => song.hasAudio || song.setId > 0;
export const setPlayerList = (songs) => { list = songs; };

// O navegador recusa o play quando a música muda no meio; os erros de verdade vêm no evento "error".
const resume = () => audio.play().catch(() => {});

function load(song, preview) {
  set({ song, preview, time: 0, duration: preview ? 0 : song.lengthMs / 1000, failed: false, beats: null });
  loadBeats(song, preview);
  audio.src = preview ? `https://b.ppy.sh/preview/${song.setId}.mp3` : `/api/audio?id=${encodeURIComponent(song.id)}`;
  resume();
  if ('mediaSession' in navigator) {
    // Aparece no controle de mídia do Windows e responde às teclas do teclado.
    navigator.mediaSession.metadata = new MediaMetadata({
      title: song.title,
      artist: song.artist,
      artwork: song.setId > 0 ? [{ src: `https://assets.ppy.sh/beatmaps/${song.setId}/covers/list@2x.jpg` }] : [],
    });
  }
}
// O ponto da música em ms, contado no tempo do mapa.
export const mapTime = () => audio.currentTime * 1000 + (state.beats?.startMs ?? 0);

// O ritmo é só enfeite: sem ele o disco pulsa sozinho.
async function loadBeats(song, preview) {
  try {
    const res = await fetch(`/api/beats?id=${encodeURIComponent(song.id)}&preview=${preview ? 1 : 0}`);
    const beats = res.ok ? await res.json() : null;
    if (state.song?.id === song.id && state.preview === preview) set({ beats });
  } catch { /* servidor fechado */ }
}

const open = (song) => load(song, !song.hasAudio);

function shuffled(songs, first) {
  const rest = songs.filter((s) => s.id !== first.id);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return [first, ...rest];
}

export function playSong(song) {
  if (state.song?.id === song.id) {
    togglePlay();
    return;
  }
  original = list.filter(canPlay);
  queue = state.shuffle ? shuffled(original, song) : original;
  open(song);
}

export function togglePlay() {
  if (state.failed) open(state.song);
  else if (audio.paused) resume();
  else audio.pause();
}

export function skip(step) {
  if (step < 0 && audio.currentTime > 3) {
    seek(0);
    return;
  }
  const at = queue.findIndex((s) => s.id === state.song.id) + step;
  const song = queue[at] ?? (state.repeat === 'all' ? queue.at(step > 0 ? 0 : -1) : null);
  if (song) open(song);
  else seek(0);
}

export function seek(time) {
  audio.currentTime = time;
  set({ time });
}

export function setVolume(volume) {
  audio.volume = volume;
  localStorage.setItem('volume', String(volume));
  set({ volume });
}

export function toggleShuffle() {
  const shuffle = !state.shuffle;
  queue = shuffle ? shuffled(original, state.song) : original;
  set({ shuffle });
}
export const cycleRepeat = () => set({ repeat: { off: 'all', all: 'one', one: 'off' }[state.repeat] });

export function closePlayer() {
  set({ song: null });
  audio.pause();
  audio.removeAttribute('src');
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = null;
}

audio.addEventListener('play', () => set({ playing: true }));
audio.addEventListener('pause', () => set({ playing: false }));
audio.addEventListener('timeupdate', () => set({ time: audio.currentTime }));
audio.addEventListener('durationchange', () => {
  if (Number.isFinite(audio.duration)) set({ duration: audio.duration });
});
audio.addEventListener('ended', () => {
  const last = queue.at(-1)?.id === state.song?.id;
  if (state.repeat === 'one' || (last && state.repeat === 'all' && queue.length === 1)) {
    seek(0);
    resume();
  } else if (!last || state.repeat === 'all') {
    skip(1);
  }
});
audio.addEventListener('error', () => {
  if (!state.song) return;
  if (!state.preview && state.song.setId > 0) load(state.song, true);
  else set({ failed: true, playing: false });
});

if ('mediaSession' in navigator) {
  const on = (name, fn) => navigator.mediaSession.setActionHandler(name, () => state.song && fn());
  on('play', resume);
  on('pause', () => audio.pause());
  on('previoustrack', () => skip(-1));
  on('nexttrack', () => skip(1));
}
