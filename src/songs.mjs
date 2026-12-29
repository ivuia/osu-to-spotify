// Transforma dificuldades do osu! em uma lista de músicas sem repetição.
import { createHash } from 'node:crypto';
import { normalize, parseTitle } from './text.mjs';

const COMPILATION = /^(various artists?|v ?a)$/;

export function filterBeatmaps(beatmaps, f = {}) {
  const collections = f.collections?.length ? new Set(f.collections) : null;
  const modes = f.modes?.length ? new Set(f.modes) : null;
  const min = Number(f.minStars) || 0;
  const max = Number(f.maxStars) || Infinity;
  const usesStars = min > 0 || max !== Infinity;
  return beatmaps.filter((m) => {
    if (modes && !modes.has(m.mode)) return false;
    // O lazer não guarda estrelas nem histórico nos arquivos .osu, então esses
    // filtros só deixam passar mapas do stable.
    if (usesStars && (m.stars === undefined || m.stars < min || m.stars > max)) return false;
    if (f.played === 'played' && !m.lastPlayed) return false;
    if (f.played === 'passed' && !m.passed) return false;
    if (collections && !m.collections?.some((c) => collections.has(c))) return false;
    return true;
  });
}

export function groupSongs(beatmaps) {
  const songs = new Map();
  const audioMs = new Map();
  for (const m of beatmaps) {
    const title = m.title || m.titleUnicode;
    const artist = m.artist || m.artistUnicode || '';
    if (!title || COMPILATION.test(normalize(artist))) continue;
    const parsed = parseTitle(title);
    const speed = parsed.tags.has('speed') ? 'speed' : '';
    const key = `${normalize(artist) || artist}|${parsed.full || title}|${speed}`;

    let song = songs.get(key);
    if (!song) {
      song = {
        id: createHash('sha1').update(key).digest('base64url').slice(0, 12),
        artist,
        title,
        artistUnicode: '',
        titleUnicode: '',
        lengthMs: 0,
        maxStars: 0,
        lastPlayed: 0,
        addedAt: 0,
        setId: 0,
        audioFile: '',
        osuFile: '', // mapa do mesmo áudio
        previewOsuFile: '', // mapa do mesmo setId, de onde sai a prévia
        games: [],
        modes: [],
      };
      songs.set(key, song);
    }
    // Quando há versão cortada e completa do mesmo mapa, fica o nome da mais longa.
    if ((m.lengthMs ?? 0) > song.lengthMs) {
      song.lengthMs = m.lengthMs;
      song.title = title;
    }
    // O áudio também vem da versão mais longa. O lazer não diz qual é o arquivo.
    if (m.audioFile && (m.lengthMs ?? 0) > (audioMs.get(key) ?? -1)) {
      audioMs.set(key, m.lengthMs ?? 0);
      song.audioFile = m.audioFile;
      song.osuFile = m.osuFile ?? '';
    }
    if (m.artistUnicode && m.artistUnicode !== artist) song.artistUnicode ||= m.artistUnicode;
    if (m.titleUnicode && m.titleUnicode !== title) song.titleUnicode ||= m.titleUnicode;
    song.maxStars = Math.max(song.maxStars, m.stars ?? 0);
    song.lastPlayed = Math.max(song.lastPlayed, m.lastPlayed ?? 0);
    song.addedAt = Math.max(song.addedAt, m.modifiedAt ?? 0);
    if (m.setId > 0) song.setId ||= m.setId;
    if (m.setId === song.setId) song.previewOsuFile ||= m.osuFile ?? '';
    if (!song.games.includes(m.game)) song.games.push(m.game);
    if (!song.modes.includes(m.mode)) song.modes.push(m.mode);
  }
  return [...songs.values()];
}

const ORDERS = {
  played: (a, b) => b.lastPlayed - a.lastPlayed || b.addedAt - a.addedAt,
  added: (a, b) => b.addedAt - a.addedAt,
  stars: (a, b) => b.maxStars - a.maxStars,
  artist: (a, b) => a.artist.localeCompare(b.artist) || a.title.localeCompare(b.title),
};

export function selectSongs(beatmaps, filters = {}) {
  const songs = groupSongs(filterBeatmaps(beatmaps, filters));
  songs.sort(ORDERS[filters.order] ?? ORDERS.played);
  const limit = Number(filters.limit) || 0;
  return limit > 0 ? songs.slice(0, limit) : songs;
}
