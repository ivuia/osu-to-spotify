// Encontra as instalações do osu! e junta os mapas do stable e do lazer.
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { readLazer } from './osu-lazer.mjs';
import { readStable } from './osu-stable.mjs';

const run = promisify(execFile);

const STABLE_KEYS = [
  'HKCU\\Software\\Classes\\osustable.File.osz\\shell\\open\\command',
  'HKCU\\Software\\Classes\\osu\\shell\\open\\command',
  'HKLM\\SOFTWARE\\Classes\\osu\\shell\\open\\command',
];

const isStable = (dir) => Boolean(dir) && existsSync(path.join(dir, 'osu!.db'));
const isLazer = (dir) => Boolean(dir) && existsSync(path.join(dir, 'client.realm'));

async function findStable() {
  const candidates = [];
  if (process.platform === 'win32') {
    for (const key of STABLE_KEYS) {
      try {
        const { stdout } = await run('reg', ['query', key, '/ve']);
        const exe = stdout.match(/"([^"]+\.exe)"/i)?.[1];
        if (exe) candidates.push(path.dirname(exe));
      } catch { /* chave não existe */ }
    }
  }
  if (process.env.LOCALAPPDATA) candidates.push(path.join(process.env.LOCALAPPDATA, 'osu!'));
  return candidates.find(isStable) ?? '';
}

async function findLazer() {
  const base = process.env.APPDATA
    ? path.join(process.env.APPDATA, 'osu')
    : path.join(process.env.HOME ?? '', '.local', 'share', 'osu');
  try {
    // O lazer permite mover os dados; o novo local fica em storage.ini.
    const ini = await readFile(path.join(base, 'storage.ini'), 'utf8');
    const custom = ini.match(/^\s*FullPath\s*=\s*(.+?)\s*$/m)?.[1];
    if (isLazer(custom)) return custom;
  } catch { /* local padrão */ }
  return isLazer(base) ? base : '';
}

export async function findInstalls() {
  const [stable, lazer] = await Promise.all([findStable(), findLazer()]);
  return { stable, lazer };
}

export async function loadLibrary({ stable, lazer }, cacheDir, onProgress) {
  const beatmaps = [];
  const collections = new Map();

  if (stable) {
    const data = await readStable(stable);
    const byHash = new Map();
    for (const c of data.collections) {
      for (const hash of c.hashes) {
        if (!byHash.has(hash)) byHash.set(hash, []);
        byHash.get(hash).push(c.name);
      }
    }
    for (const m of data.beatmaps) {
      m.game = 'stable';
      m.collections = byHash.get(m.md5);
      for (const name of m.collections ?? []) collections.set(name, (collections.get(name) ?? 0) + 1);
      beatmaps.push(m);
    }
  }

  if (lazer) {
    const data = await readLazer(lazer, path.join(cacheDir, 'lazer.json'), onProgress);
    for (const m of data.beatmaps) beatmaps.push({ ...m, game: 'lazer' });
  }

  return {
    beatmaps,
    collections: [...collections].map(([name, maps]) => ({ name, maps })).sort((a, b) => a.name.localeCompare(b.name)),
  };
}
