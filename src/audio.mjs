// Entrega um arquivo de áudio aos pedaços, como o navegador pede para poder avançar e voltar.
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';

const TYPES = {
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.flac': 'audio/flac',
};

// "bytes=100-", "bytes=100-199" ou "bytes=-50". Devolve null se não couber no arquivo.
export function parseRange(header, size) {
  const found = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!found || (!found[1] && !found[2])) return null;
  const start = found[1] ? Number(found[1]) : Math.max(0, size - Number(found[2]));
  const end = found[1] && found[2] ? Math.min(Number(found[2]), size - 1) : size - 1;
  return start <= end ? { start, end } : null;
}

// Devolve false quando o arquivo não existe mais.
export async function sendAudio(req, res, file) {
  const type = TYPES[path.extname(file).toLowerCase()];
  const info = type && await stat(file).catch(() => null);
  if (!info?.isFile() || !info.size) return false;

  const headers = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store', 'Cross-Origin-Resource-Policy': 'same-origin' };
  const wanted = req.headers.range;
  const range = wanted ? parseRange(wanted, info.size) : { start: 0, end: info.size - 1 };
  if (!range) {
    res.writeHead(416, { 'Content-Range': `bytes */${info.size}` });
    res.end();
    return true;
  }
  headers['Content-Length'] = range.end - range.start + 1;
  if (wanted) headers['Content-Range'] = `bytes ${range.start}-${range.end}/${info.size}`;
  res.writeHead(wanted ? 206 : 200, headers);
  // Trocar de música ou pular um trecho corta a conexão no meio, e isso é normal.
  await pipeline(createReadStream(file, range), res).catch(() => {});
  return true;
}
