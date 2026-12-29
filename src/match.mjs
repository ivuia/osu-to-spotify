// Escolhe, entre os resultados do Spotify, a faixa que corresponde a uma música do osu!.
import { artistNames, artistSimilarity, hasLatin, normalize, parseTitle, similarity } from './text.mjs';

const MAX_QUERY = 200; // o limite da API é 250

// ':' e aspas têm significado especial na busca do Spotify.
const queryText = (...parts) => parts.join(' ').replace(/[":*]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_QUERY);

const mainArtist = (artist) => artist.split(/\s*(?:,|\bfeat\b|\bft\b|\bvs\b|[(（])/i)[0].trim() || artist;

// No máximo duas buscas por música, para poupar a cota da conta.
export function buildQueries(song) {
  const title = parseTitle(song.title);
  const first = queryText(title.search, mainArtist(song.artist));
  const unicodeTitle = song.titleUnicode ? parseTitle(song.titleUnicode).search : '';
  const unicodeArtist = song.artistUnicode ? mainArtist(song.artistUnicode) : '';
  const second = unicodeTitle || unicodeArtist
    ? queryText(unicodeTitle || title.search, unicodeArtist || mainArtist(song.artist))
    : queryText(title.search);
  return [...new Set([first, second])].filter(Boolean);
}

function titleSimilarity(a, b) {
  return Math.max(similarity(a.full, b.full), 0.96 * similarity(a.core, b.core));
}

export function scoreTrack(song, track) {
  const mine = parseTitle(song.title);
  const mineUnicode = song.titleUnicode ? parseTitle(song.titleUnicode) : null;
  const theirs = parseTitle(track.name, { dashSuffix: true });
  const wholeName = normalize(track.name);

  let title = Math.max(titleSimilarity(mine, theirs), similarity(mine.full, wholeName));
  if (mineUnicode) {
    title = Math.max(title, titleSimilarity(mineUnicode, theirs), similarity(mineUnicode.full, wholeName));
  }

  const myArtists = artistNames(song.artist, song.artistUnicode, ...mine.feat);
  const theirArtists = artistNames(...track.artists, ...theirs.feat);
  const artist = artistSimilarity(myArtists, theirArtists);
  // Um lado em japonês e o outro em letras latinas: não dá para comparar.
  const artistUnknown = artist < 0.6 && myArtists.some(hasLatin) !== theirArtists.some(hasLatin);

  // Remix, versão ao vivo, acelerada etc. de um lado só.
  const conflicts = [];
  for (const tag of new Set([...mine.tags, ...theirs.tags])) {
    if (mine.tags.has(tag) !== theirs.tags.has(tag)) conflicts.push(tag);
  }
  if (mine.tags.has('remix') && theirs.tags.has('remix') && similarity(mine.full, theirs.full) < 0.8) {
    conflicts.push('remix');
  }

  const mapSec = song.lengthMs / 1000;
  const trackSec = track.durationMs / 1000;
  // Em mapas cortados, duração igual só indicaria a versão de TV da faixa.
  const sameLength = mapSec > 0 && !mine.cut && Math.abs(trackSec - mapSec) <= Math.max(6, mapSec * 0.04);
  const tooShort = mapSec > trackSec + 20; // mapa bem mais longo que a faixa

  const score = 0.6 * title
    + 0.4 * (artistUnknown ? 0.6 : artist)
    + (sameLength ? 0.04 : 0)
    - 0.2 * Math.min(conflicts.length, 2)
    - (tooShort ? 0.1 : 0)
    - (theirs.cut ? 0.03 : 0); // entre a versão de TV e a completa, prefere a completa

  let level = 'none';
  if (title >= 0.85 && artist >= 0.75 && !conflicts.length && !tooShort) level = 'sure';
  else if (title >= 0.6 && artist >= 0.6) level = 'maybe';
  else if (title >= 0.9 && (artistUnknown || sameLength)) level = 'maybe';
  return { score, level, title, artist, conflicts, tooShort };
}

// O que a pessoa precisa conferir em uma faixa duvidosa.
function doubt({ conflicts, tooShort, artist }) {
  if (conflicts.length) return conflicts[0];
  if (tooShort) return 'short';
  return artist < 0.75 ? 'artist' : 'title';
}

const RANK = { sure: 2, maybe: 1, none: 0 };

export function pickMatch(song, tracks) {
  const seen = new Set();
  const scored = [];
  tracks.forEach((track, index) => {
    if (seen.has(track.uri)) return;
    seen.add(track.uri);
    const s = scoreTrack(song, track);
    // Em empate vale a ordem do Spotify, que já leva popularidade em conta.
    scored.push({ track, level: s.level, score: s.score - index * 0.001, doubt: s.level === 'maybe' ? doubt(s) : undefined });
  });
  scored.sort((a, b) => RANK[b.level] - RANK[a.level] || b.score - a.score);
  const best = scored[0];
  if (!best || best.level === 'none') {
    return { level: 'none', track: null, others: scored.slice(0, 4).map((s) => s.track) };
  }
  return { level: best.level, doubt: best.doubt, track: best.track, others: scored.slice(1, 5).map((s) => s.track) };
}

// O resultado com as buscas já salvas; null se nenhuma foi feita. `retry` avisa que a
// primeira não convenceu e a segunda ainda não foi feita.
export function matchSaved(song, savedSearch) {
  const tracks = [];
  let result = null;
  for (const query of buildQueries(song)) {
    const saved = savedSearch(query);
    if (!saved) return result && { ...result, retry: true };
    tracks.push(...saved);
    result = pickMatch(song, tracks);
    if (result.level === 'sure') break;
  }
  return result;
}

// Faz só a próxima busca que falta para a música.
export async function matchNext(song, search, savedSearch) {
  const known = matchSaved(song, savedSearch);
  if (known && !known.retry) return known;
  await search(buildQueries(song).find((q) => !savedSearch(q)));
  return matchSaved(song, savedSearch);
}
