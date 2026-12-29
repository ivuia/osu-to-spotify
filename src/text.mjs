// Limpeza e comparação de títulos e artistas.

const FOLD = { ø: 'o', đ: 'd', ł: 'l', ß: 'ss', æ: 'ae', œ: 'oe', $: 's' };

// Minúsculas, sem acentos latinos, só letras e números de qualquer alfabeto.
export function normalize(text) {
  return String(text ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[øđłßæœ$]/g, (c) => FOLD[c])
    .replace(/['’`´]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

// Iguala as formas comuns de escrever japonês em letras latinas (ou/oo/ō, wo/o).
const foldRomaji = (s) => s.replace(/\bwo\b/g, 'o').replace(/ou|oo|oh(?![aeiou])/g, 'o').replace(/uu/g, 'u');

function dice(a, b) {
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;
  const grams = new Map();
  for (let i = 0; i < a.length - 1; i++) {
    const g = a.slice(i, i + 2);
    grams.set(g, (grams.get(g) ?? 0) + 1);
  }
  let hits = 0;
  for (let i = 0; i < b.length - 1; i++) {
    const g = b.slice(i, i + 2);
    const left = grams.get(g) ?? 0;
    if (left > 0) {
      hits++;
      grams.set(g, left - 1);
    }
  }
  return (2 * hits) / (a.length + b.length - 2);
}

const compact = (s) => s.replaceAll(' ', '');

// Semelhança entre dois textos já normalizados, de 0 a 1.
export function similarity(a, b) {
  if (!a || !b) return 0;
  const direct = dice(compact(a), compact(b));
  if (direct === 1) return 1;
  return Math.max(direct, 0.98 * dice(compact(foldRomaji(a)), compact(foldRomaji(b))));
}

// Palavras que só indicam corte ou duração: a música é a mesma.
const NEUTRAL = new Set(
  ('tv size ver version edit cut short long full extended game anime movie radio original mix '
    + 'op ed opening ending theme album single and bms remaster remastered feat').split(' '),
);
const CUT = /\b(tv|cut|short|game|anime|movie|radio|op|ed|opening|ending)\b/;
const VARIANTS = [
  ['speed', /\b(nightcore|daycore|sped ?up|speed(ed)? ?up|slowed|super slowed)\b/],
  ['remix', /\b(remix|rmx|bootleg|refix|rework|flip|mashup|vip)\b/],
  ['instrumental', /\b(instrumental|inst|off vocal|karaoke|backing track|minus one)\b|カラオケ/],
  ['live', /\blive\b/],
  ['arrange', /\b(acoustic|piano|orchestral?|music box|8 ?bit|lo ?fi|cover|tribute|arrange(ment|d)?)\b/],
];
const SPEED_WORDS = new Set(['nightcore', 'daycore', 'sped', 'speed', 'speeded', 'up', 'slowed', 'super', 'reverb']);

const BRACKETS = /\(([^()]*)\)|\[([^\[\]]*)\]|（([^（）]*)）|【([^【】]*)】|<([^<>]*)>/g;
const FEAT = /^\s*(?:feat|ft|featuring|with|w\/)\b[.\s]*(.+)$/i;
const TRAILING_FEAT = /\s(?:feat|ft|featuring)\b[.\s]+(.+)$/i;
const TRAILING_CUT = /\s[-~]?\s*((?:tv|short|cut|movie|game|anime)[\s-]*(?:size|ver\.?|version|edit)|(?:sped|speed)[\s-]*up(?:\s*ver\.?)?)\s*[-~]?\s*$/i;

/**
 * Separa um título em partes comparáveis.
 * - search: texto para a busca (sem marcas de corte e participações)
 * - full:   normalizado, mantendo nome de remix etc.
 * - core:   normalizado, sem nada entre parênteses
 */
export function parseTitle(raw, { dashSuffix = false } = {}) {
  let text = String(raw ?? '').trim();
  const tags = new Set();
  const feat = [];
  let cut = false;
  const kept = [];

  const classify = (segment) => {
    const featured = segment.match(FEAT);
    if (featured) {
      feat.push(featured[1].trim());
      return false;
    }
    if (/^\s*(cv|vo|vocal)\s*[.:：]/i.test(segment)) {
      feat.push(segment.replace(/^[^.:：]*[.:：]\s*/, ''));
      return false;
    }
    const norm = normalize(segment);
    for (const [tag, pattern] of VARIANTS) if (pattern.test(norm)) tags.add(tag);
    const words = norm.split(' ').filter(Boolean);
    const lengthOnly = words.every((w) => NEUTRAL.has(w) || SPEED_WORDS.has(w) || /^(19|20)\d\d$/.test(w));
    if (lengthOnly && CUT.test(norm)) cut = true;
    return !lengthOnly;
  };

  if (dashSuffix) {
    const dash = text.search(/\s[-–—]\s/);
    if (dash > 0) {
      const suffix = text.slice(dash).replace(/^\s[-–—]\s/, '');
      text = text.slice(0, dash);
      if (classify(suffix)) kept.push(suffix);
    }
  }

  // Também vale sem parênteses: "Colors -sasakure.UK Futurelogic Remix-".
  if (/\b(remix|rmx|bootleg)\b/.test(normalize(raw))) tags.add('remix');

  const searchParts = [];
  text = text.replace(BRACKETS, (whole, ...groups) => {
    const segment = groups.slice(0, 5).find((g) => g !== undefined) ?? '';
    if (classify(segment)) {
      kept.push(segment);
      searchParts.push(segment);
    }
    return ' ';
  });

  const trailing = text.match(TRAILING_CUT);
  if (trailing && trailing.index > 0) {
    classify(trailing[1]);
    text = text.slice(0, trailing.index);
  }
  const featured = text.match(TRAILING_FEAT);
  if (featured) {
    feat.push(featured[1].trim());
    text = text.slice(0, featured.index);
  }

  text = text.replace(/\s+/g, ' ').trim();
  let core = normalize(text);
  let search = [text, ...searchParts].join(' ').trim();
  if (!core) {
    // Título inteiro entre parênteses, ou só símbolos.
    core = normalize(raw);
    search = String(raw ?? '').trim();
  }
  if (tags.has('speed') && !/nightcore|daycore|slowed|sped|speed/i.test(search)) search += ' sped up';
  const full = normalize([text, ...kept].join(' ')) || core;
  return { search, full, core, tags, cut, feat };
}

const ARTIST_SPLIT = /\s*(?:,|;|、|&|＆|\+|×|\/|\*|☆|\s[xX]\s|\bvs\.?\s|\bfeat\b\.?|\bft\b\.?|\bfeaturing\b|\bwith\b|\bfrom\b|\band\b)\s*/i;

// Todos os nomes pelos quais o artista pode aparecer, com o texto completo primeiro.
export function artistNames(...raws) {
  const names = new Map();
  const add = (name) => {
    const trimmed = String(name ?? '').trim();
    const key = normalize(trimmed);
    if (key && !names.has(key)) names.set(key, trimmed);
  };
  for (const raw of raws) {
    if (!raw) continue;
    add(raw);
    const inside = [];
    const outside = String(raw).replace(/[(（\[]([^()（）\[\]]*)[)）\]]/g, (_, g) => {
      inside.push(g.replace(/^\s*(cv|vo)\s*[.:：]?\s*/i, ''));
      return ' ';
    });
    add(outside);
    for (const part of [outside, ...inside].flatMap((s) => s.split(ARTIST_SPLIT))) add(part);
  }
  return [...names.keys()];
}

const sortWords = (s) => s.split(' ').sort().join(' ');

// Melhor semelhança entre qualquer par de nomes; a ordem nome/sobrenome não importa.
export function artistSimilarity(namesA, namesB) {
  let best = 0;
  for (const a of namesA) {
    for (const b of namesB) {
      best = Math.max(best, similarity(a, b), a.includes(' ') ? similarity(sortWords(a), sortWords(b)) : 0);
      if (best === 1) return 1;
    }
  }
  return best;
}

export const hasLatin = (s) => /[a-z]/.test(s);
