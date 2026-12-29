import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { parseOsuFile, readLazer } from '../src/osu-lazer.mjs';
import { parseOsuDb } from '../src/osu-stable.mjs';
import { selectSongs } from '../src/songs.mjs';

const i = (size, method) => (v) => { const b = Buffer.alloc(size); b[method](v); return b; };
const u8 = (v) => Buffer.from([v]);
const i16 = i(2, 'writeInt16LE'); const i32 = i(4, 'writeInt32LE'); const f32 = i(4, 'writeFloatLE'); const f64 = i(8, 'writeDoubleLE');
const i64 = (v) => { const b = Buffer.alloc(8); b.writeBigInt64LE(BigInt(v)); return b; };
const str = (s) => {
  if (!s) return u8(0);
  const data = Buffer.from(s); const len = []; let n = data.length;
  do { len.push((n & 127) | (n > 127 ? 128 : 0)); n >>= 7; } while (n);
  return Buffer.concat([u8(11), Buffer.from(len), data]);
};
const stars = (v, asFloat) => Buffer.concat([i32(1), u8(8), i32(0), u8(asFloat ? 12 : 13), asFloat ? f32(v) : f64(v)]);
const PLAYED = 638700000000000000n;

function db(version, asFloat, title = 'Título') {
  return Buffer.concat([
    i32(version), i32(1), u8(1), i64(0), str('eu'), i32(1),
    str('Artista'), str('アーティスト'), str(title), str(''), str('mapper'), str('Hard'), str('a.mp3'), str('md5'), str('x.osu'),
    u8(4), i16(1), i16(1), i16(1), i64(PLAYED), f32(9), f32(4), f32(6), f32(8), f64(1.4),
    stars(5.5, asFloat), i32(0), i32(0), i32(0), i32(80000), i32(90000), i32(100),
    i32(1), f64(300), f64(0), u8(1), i32(11), i32(22), i32(33), u8(2), u8(9), u8(9), u8(9),
    i16(0), f32(0.7), u8(0), str('fonte'), str('t'.repeat(300)), i16(0), str(''), u8(0), i64(PLAYED), u8(0), str('pasta'),
    i64(0), u8(0), u8(0), u8(0), u8(0), u8(0), i32(0), u8(0), i32(1),
  ]);
}

test('lê osu!.db no formato antigo e no novo', () => {
  for (const [version, asFloat] of [[20240101, false], [20261228, true]]) {
    const [m] = parseOsuDb(db(version, asFloat)).beatmaps;
    assert.equal(m.title, 'Título');
    assert.equal(m.artistUnicode, 'アーティスト');
    assert.equal(m.stars, 5.5);
    assert.equal(m.lengthMs, 90000);
    assert.equal(m.setId, 22);
    assert.equal(m.passed, true);
    assert.equal(new Date(m.lastPlayed).getUTCFullYear(), 2024);
    assert.equal(m.folder, 'pasta');
  }
});

test('avisa quando o formato do osu!.db não bate', () => {
  assert.throws(() => parseOsuDb(Buffer.concat([db(20261228, true), Buffer.alloc(8)])), /unrecognized/);
  assert.throws(() => parseOsuDb(db(20150101, false)), /old version/);
});

test('lê mapas do lazer e guarda em cache', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'lazer-'));
  try {
    const text = 'osu file format v14\r\n\r\n[General]\r\nMode: 3\r\n[Metadata]\r\nTitle:A: B\r\nArtist:C\r\nBeatmapSetID:7\r\n[HitObjects]\r\n1,1,500,1,0\r\n1,1,61000,1,0\r\n';
    assert.equal(parseOsuFile(text).title, 'A: B');
    for (const [hash, body] of [['abc1', text], ['abd2', 'ID3 áudio']]) {
      await mkdir(path.join(dir, 'files', hash[0], hash.slice(0, 2)), { recursive: true });
      await writeFile(path.join(dir, 'files', hash[0], hash.slice(0, 2), hash), body);
    }
    const cache = path.join(dir, 'cache.json');
    const first = await readLazer(dir, cache);
    assert.deepEqual(first.beatmaps.map((m) => [m.title, m.mode, m.lengthMs, m.setId]), [['A: B', 'mania', 61000, 7]]);
    let pending = -1;
    const again = await readLazer(dir, cache, (_, total) => { pending = total; });
    assert.equal(pending, 0);
    assert.equal(again.beatmaps.length, 1);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('junta versões repetidas e aplica filtros', () => {
  const base = { artist: 'X', mode: 'osu', game: 'stable', stars: 3, lastPlayed: 0, passed: false, modifiedAt: 1 };
  const maps = [
    { ...base, title: 'Song (TV Size)', lengthMs: 90000, lastPlayed: 5, collections: ['fav'] },
    { ...base, title: 'Song', lengthMs: 240000, stars: 6 },
    { ...base, title: 'Song (Nightcore Mix)', lengthMs: 200000 },
    { ...base, title: 'Other', lengthMs: 1000, mode: 'taiko' },
    { ...base, artist: 'Various Artists', title: 'Pack', lengthMs: 1000 },
    { title: 'Lazer', artist: 'Y', mode: 'osu', game: 'lazer', lengthMs: 1000 },
  ];
  const all = selectSongs(maps);
  assert.deepEqual(all.map((s) => s.title).sort(), ['Lazer', 'Other', 'Song', 'Song (Nightcore Mix)']);
  assert.equal(all[0].title, 'Song');
  assert.deepEqual(selectSongs(maps, { minStars: '5' }).map((s) => s.title), ['Song']);
  assert.deepEqual(selectSongs(maps, { collections: ['fav'] }).map((s) => s.title), ['Song (TV Size)']);
  assert.deepEqual(selectSongs(maps, { modes: ['taiko'] }).map((s) => s.title), ['Other']);
  assert.equal(selectSongs(maps, { limit: '2' }).length, 2);
});
