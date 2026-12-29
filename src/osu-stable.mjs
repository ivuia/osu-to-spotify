// Leitura do osu! stable: osu!.db (mapas) e collection.db (coleções).
// Só lê; nunca escreve na pasta do jogo.
import { readFile } from 'node:fs/promises';
import { userInfo } from 'node:os';
import path from 'node:path';

const TICKS_AT_EPOCH = 621355968000000000n;
const MODES = ['osu', 'taiko', 'catch', 'mania'];
const GRADE_NONE = 9;

class Reader {
  constructor(buffer) {
    this.b = buffer;
    this.p = 0;
  }
  skip(n) {
    this.p += n;
    if (this.p > this.b.length) throw new Error('unexpected end of file');
  }
  u8() { const v = this.b.readUInt8(this.p); this.p += 1; return v; }
  bool() { return this.u8() !== 0; }
  i16() { const v = this.b.readInt16LE(this.p); this.p += 2; return v; }
  i32() { const v = this.b.readInt32LE(this.p); this.p += 4; return v; }
  i64() { const v = this.b.readBigInt64LE(this.p); this.p += 8; return v; }
  f32() { const v = this.b.readFloatLE(this.p); this.p += 4; return v; }
  f64() { const v = this.b.readDoubleLE(this.p); this.p += 8; return v; }
  str() {
    const flag = this.u8();
    if (flag === 0) return '';
    if (flag !== 0x0b) throw new Error(`invalid text at position ${this.p - 1}`);
    let len = 0;
    let shift = 0;
    let byte;
    do {
      byte = this.u8();
      len += (byte & 0x7f) * 2 ** shift;
      shift += 7;
    } while (byte & 0x80);
    const start = this.p;
    this.skip(len);
    return this.b.toString('utf8', start, start + len);
  }
  // Data .NET (ticks de 100 ns desde o ano 1) para ms desde 1970; 0 = sem data.
  date() {
    const ticks = this.i64();
    return ticks <= TICKS_AT_EPOCH ? 0 : Number((ticks - TICKS_AT_EPOCH) / 10000n);
  }
}

// Lista de pares (mods, estrelas). Até 2025 era int+double; depois, int+float.
function readStars(r) {
  const count = r.i32();
  let nomod = 0;
  for (let i = 0; i < count; i++) {
    r.skip(1);
    const mods = r.i32();
    const type = r.u8();
    let value;
    if (type === 0x0d) value = r.f64();
    else if (type === 0x0c) value = r.f32();
    else throw new Error(`unknown star rating type: ${type}`);
    if (mods === 0) nomod = value;
  }
  return nomod;
}

export function parseOsuDb(buffer) {
  const r = new Reader(buffer);
  const version = r.i32();
  if (version < 20191106) {
    throw new Error(`osu!.db is from an old version (${version}). Open osu! once to update it.`);
  }
  r.i32(); // pastas
  r.bool(); // conta desbloqueada
  r.i64(); // data de desbloqueio
  r.str(); // nome do jogador
  const count = r.i32();
  const beatmaps = [];

  for (let i = 0; i < count; i++) {
    const m = {};
    m.artist = r.str();
    m.artistUnicode = r.str();
    m.title = r.str();
    m.titleUnicode = r.str();
    m.creator = r.str();
    m.difficulty = r.str();
    m.audio = r.str();
    m.md5 = r.str();
    m.osu = r.str();
    m.status = r.u8();
    r.skip(6); // círculos, sliders, spinners
    m.modifiedAt = r.date();
    r.skip(16 + 8); // AR CS HP OD, velocidade do slider
    const stars = [readStars(r), readStars(r), readStars(r), readStars(r)];
    r.i32(); // drain
    m.lengthMs = r.i32();
    r.i32(); // preview
    r.skip(r.i32() * 17); // timing points
    m.beatmapId = r.i32();
    m.setId = r.i32();
    r.i32(); // tópico no fórum
    const grades = [r.u8(), r.u8(), r.u8(), r.u8()];
    r.skip(2 + 4); // offset local, stack leniency
    const mode = r.u8();
    m.mode = MODES[mode] ?? 'osu';
    m.stars = stars[mode] ?? 0;
    m.passed = grades.some((g) => g !== GRADE_NONE);
    m.source = r.str();
    r.str(); // tags
    r.i16(); // offset online
    r.str(); // fonte do título
    r.bool(); // "nunca jogado"
    m.lastPlayed = r.date();
    r.bool(); // osz2
    m.folder = r.str();
    r.skip(8 + 5 + 4 + 1); // verificação, opções visuais, velocidade no mania
    beatmaps.push(m);
  }

  // Depois do último mapa sobra só um int de permissões. Se sobrar outra coisa,
  // o formato mudou e os dados lidos não são confiáveis.
  if (buffer.length - r.p !== 4) {
    throw new Error(`unrecognized osu!.db format (version ${version})`);
  }
  return { version, beatmaps };
}

export function parseCollectionDb(buffer) {
  const r = new Reader(buffer);
  r.i32();
  const count = r.i32();
  const collections = [];
  for (let i = 0; i < count; i++) {
    const name = r.str();
    const size = r.i32();
    const hashes = [];
    for (let j = 0; j < size; j++) hashes.push(r.str());
    collections.push({ name, hashes });
  }
  return collections;
}

// A pasta de mapas pode ter sido trocada nas opções do jogo.
async function songsFolder(dir) {
  try {
    const config = await readFile(path.join(dir, `osu!.${userInfo().username}.cfg`), 'utf8');
    return path.resolve(dir, config.match(/^BeatmapDirectory\s*=\s*(.+?)\s*$/m)?.[1] ?? 'Songs');
  } catch {
    return path.join(dir, 'Songs');
  }
}

export async function readStable(dir) {
  const { version, beatmaps } = parseOsuDb(await readFile(path.join(dir, 'osu!.db')));
  const songs = await songsFolder(dir);
  for (const m of beatmaps) {
    if (m.folder && m.audio) m.audioFile = path.join(songs, m.folder, m.audio);
    if (m.folder && m.osu) m.osuFile = path.join(songs, m.folder, m.osu);
  }
  let collections = [];
  try {
    collections = parseCollectionDb(await readFile(path.join(dir, 'collection.db')));
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  return { version, beatmaps, collections };
}
