// Leitura do osu! lazer. O banco dele (client.realm) exige uma biblioteca nativa,
// então lemos direto os arquivos .osu guardados em files/x/xx/<hash>.
// O nome do arquivo é o hash do conteúdo, logo o que já foi lido nunca muda
// e pode ficar em cache para sempre.
import { open, readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const MAGIC = 'osu file format';
const MODES = ['osu', 'taiko', 'catch', 'mania'];
const PARALLEL = 48;

export function parseOsuFile(text) {
  const m = { mode: 'osu', lengthMs: 0, setId: -1, beatmapId: 0 };
  let section = '';
  let lastObject = '';
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('//')) continue;
    if (line[0] === '[' && line.endsWith(']')) {
      section = line.slice(1, -1);
      continue;
    }
    if (section === 'HitObjects') {
      lastObject = line;
      continue;
    }
    if (section !== 'General' && section !== 'Metadata') continue;
    const colon = line.indexOf(':');
    if (colon < 0) continue;
    const key = line.slice(0, colon).trim();
    const value = line.slice(colon + 1).trim();
    if (key === 'Title') m.title = value;
    else if (key === 'TitleUnicode') m.titleUnicode = value;
    else if (key === 'Artist') m.artist = value;
    else if (key === 'ArtistUnicode') m.artistUnicode = value;
    else if (key === 'Creator') m.creator = value;
    else if (key === 'Version') m.difficulty = value;
    else if (key === 'Source') m.source = value;
    else if (key === 'AudioFilename') m.audio = value;
    else if (key === 'Mode') m.mode = MODES[Number(value)] ?? 'osu';
    else if (key === 'BeatmapID') m.beatmapId = Number(value) || 0;
    else if (key === 'BeatmapSetID') m.setId = Number(value) || -1;
  }
  m.lengthMs = Number(lastObject.split(',')[2]) || 0;
  return m;
}

async function readIfBeatmap(file) {
  const handle = await open(file, 'r');
  let isBeatmap;
  try {
    const head = Buffer.alloc(32);
    const { bytesRead } = await handle.read(head, 0, 32, 0);
    isBeatmap = head.toString('latin1', 0, bytesRead).includes(MAGIC);
  } finally {
    await handle.close();
  }
  return isBeatmap ? parseOsuFile(await readFile(file, 'utf8')) : null;
}

async function listHashes(filesDir) {
  const found = [];
  const firstLevel = (await readdir(filesDir, { withFileTypes: true })).filter((d) => d.isDirectory());
  for (const a of firstLevel) {
    const second = (await readdir(path.join(filesDir, a.name), { withFileTypes: true })).filter((d) => d.isDirectory());
    const lists = await Promise.all(second.map((b) => readdir(path.join(filesDir, a.name, b.name))));
    for (const list of lists) found.push(...list);
  }
  return found;
}

const fileOf = (filesDir, hash) => path.join(filesDir, hash[0], hash.slice(0, 2), hash);

export async function readLazer(dir, cacheFile, onProgress = () => {}) {
  const filesDir = path.join(dir, 'files');
  let cache = {};
  try {
    cache = JSON.parse(await readFile(cacheFile, 'utf8'));
  } catch { /* primeira leitura */ }

  const hashes = await listHashes(filesDir);
  const present = new Set(hashes);
  for (const hash of Object.keys(cache)) if (!present.has(hash)) delete cache[hash];

  const pending = hashes.filter((h) => !(h in cache));
  let done = 0;
  let next = 0;
  onProgress(0, pending.length);
  const worker = async () => {
    while (next < pending.length) {
      const hash = pending[next++];
      try {
        // 0 = arquivo que não é mapa (áudio, imagem...), para não reabrir depois.
        cache[hash] = (await readIfBeatmap(fileOf(filesDir, hash))) ?? 0;
      } catch { /* arquivo em uso ou apagado durante a leitura */ }
      if (++done % 200 === 0) onProgress(done, pending.length);
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  onProgress(pending.length, pending.length);

  if (pending.length) {
    await mkdir(path.dirname(cacheFile), { recursive: true });
    await writeFile(cacheFile, JSON.stringify(cache));
  }
  const maps = Object.entries(cache).filter(([, m]) => m && m.title);
  return { beatmaps: maps.map(([hash, m]) => ({ ...m, osuFile: fileOf(filesDir, hash) })) };
}
