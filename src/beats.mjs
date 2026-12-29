// O ritmo da música, tirado da seção [TimingPoints] do arquivo .osu.
import { readFile } from 'node:fs/promises';

const FASTEST_MS = 200; // 300 BPM; acima disso conta uma batida sim, outra não

// Devolve { previewMs, points: [[início em ms, ms por batida, batidas por compasso]] }.
export function parseBeats(text) {
  // Até a versão 4 do formato, os tempos eram gravados 24 ms adiantados.
  const shift = Number(text.match(/osu file format v(\d+)/)?.[1] ?? 14) < 5 ? 24 : 0;
  const points = [];
  let previewMs = -1;
  let section = '';
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (line[0] === '[') {
      section = line;
      if (section === '[HitObjects]') break;
    } else if (section === '[General]' && line.startsWith('PreviewTime')) {
      previewMs = Number(line.split(':')[1]);
    } else if (section === '[TimingPoints]') {
      const [time, length, meter, , , , own] = line.split(',');
      // Os pontos herdados (length negativo) só mudam a velocidade dos sliders.
      let beat = Number(length);
      if (!line || own === '0' || !(beat > 0) || !Number.isFinite(Number(time))) continue;
      while (beat < FASTEST_MS) beat *= 2;
      points.push([Number(time) + shift, beat, Number(meter) || 4]);
    }
  }
  points.sort((a, b) => a[0] - b[0]);
  return { previewMs: previewMs >= 0 ? previewMs + shift : -1, points };
}

// `preview` pede o ritmo para o trecho de 10 segundos do site, que começa no meio da música.
export async function readBeats(file, preview) {
  if (!file) return { startMs: 0, points: [] };
  try {
    const { previewMs, points } = parseBeats(await readFile(file, 'utf8'));
    if (!preview) return { startMs: 0, points };
    return previewMs < 0 ? { startMs: 0, points: [] } : { startMs: previewMs, points };
  } catch {
    return { startMs: 0, points: [] }; // mapa apagado: o disco pulsa em um ritmo fixo
  }
}
