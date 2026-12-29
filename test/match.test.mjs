import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildQueries, matchNext, matchSaved, pickMatch } from '../src/match.mjs';
import { parseTitle } from '../src/text.mjs';

const song = (artist, title, sec, extra = {}) => ({ artist, title, artistUnicode: '', titleUnicode: '', lengthMs: sec * 1000, ...extra });
let n = 0;
const t = (name, artists, sec) => ({ uri: `spotify:track:${++n}`, name, artists: [].concat(artists), durationMs: sec * 1000 });
const level = (s, ...tracks) => pickMatch(s, tracks).level;

test('marcas de corte saem da busca, nomes de remix ficam', () => {
  assert.equal(parseTitle('Kuusou Mesorogiwi (TV Size)').search, 'Kuusou Mesorogiwi');
  assert.equal(parseTitle('Title -TV Ver.-').search, 'Title');
  assert.equal(parseTitle('Title TV Size').search, 'Title');
  assert.equal(parseTitle('own the sky (el poco maro Remix)').search, 'own the sky el poco maro Remix');
  assert.deepEqual([...parseTitle('Life Sux (Sped Up & Cut Ver.)').tags], ['speed']);
  assert.equal(parseTitle('Anisakis -somatic mutation type "Forza"-').full, 'anisakis somatic mutation type forza');
  assert.equal(parseTitle('(Live)').search, '(Live)');
});

test('busca em letras latinas primeiro e em japonês depois', () => {
  const s = song('Yousei Teikoku', 'Kuusou Mesorogiwi (TV Size)', 86, { artistUnicode: '妖精帝國', titleUnicode: '空想メソロギヰ (TV Size)' });
  assert.deepEqual(buildQueries(s), ['Kuusou Mesorogiwi Yousei Teikoku', '空想メソロギヰ 妖精帝國']);
  for (const q of buildQueries(song('a:b', 'x "y" '.repeat(80), 1))) {
    assert.ok(q.length <= 250);
    assert.doesNotMatch(q, /[":]/);
  }
});

test('casos certos', () => {
  assert.equal(level(song('Yousei Teikoku', 'Kuusou Mesorogiwi (TV Size)', 86, { artistUnicode: '妖精帝國', titleUnicode: '空想メソロギヰ (TV Size)' }), t('空想メソロギヰ', '妖精帝國', 278)), 'sure');
  assert.equal(level(song('Tamura Yukari', 'Fantastic future', 250), t('Fantastic Future', 'Yukari Tamura', 251)), 'sure');
  assert.equal(level(song('Ke$ha', 'Die Young', 210), t('Die Young', 'Kesha', 211)), 'sure');
  assert.equal(level(song('Camellia feat. Nanahira', 'Bassdrop Freaks', 200), t('Bassdrop Freaks (feat. Nanahira)', ['Camellia', 'Nanahira'], 201)), 'sure');
  assert.equal(level(song('m-flo + Bella Blue', 'own the sky (el poco maro Remix)', 309), t('own the sky - el poco maro Remix', 'm-flo', 312)), 'sure');
  assert.equal(level(song('Gun N Roses', 'Paradise City', 400), t('Paradise City - Remastered 2018', "Gun N' Roses", 406)), 'sure');
});

test('casos que precisam de revisão ou não servem', () => {
  assert.notEqual(level(song('Mr Probz', 'Waves', 298), t('Waves - Robin Schulz Remix', 'Mr. Probz', 298)), 'sure');
  assert.notEqual(level(song('m-flo', 'own the sky (el poco maro Remix)', 309), t('own the sky - Another Guy Remix', 'm-flo', 312)), 'sure');
  assert.notEqual(level(song('Kesha', 'Die Young (Nightcore Mix)', 154), t('Die Young', 'Kesha', 211)), 'sure');
  assert.notEqual(level(song('DragonForce', 'The Last Journey Home', 490), t('The Last Journey Home', 'DragonForce', 60)), 'sure');
  assert.equal(level(song('Receptor', 'Adrenaline', 344), t('Adrenaline', 'Simple Creatures', 180)), 'none');
  assert.equal(level(song('xi', 'Blue Zenith', 250), t('Freedom Dive', 'xi', 250)), 'none');
  assert.equal(level(song('xi', 'Blue Zenith', 250)), 'none');
});

test('reconhece remix sem parênteses', () => {
  const s = song('dj TAKA', 'Colors -sasakure.UK Futurelogic Remix-', 120);
  assert.notEqual(level(s, t('Colors', 'dj TAKA', 120)), 'sure');
  assert.equal(level(s, t('Colors (sasakure.UK Futurelogic Remix)', 'dj TAKA', 260)), 'sure');
});

test('diz o que conferir em cada faixa duvidosa', () => {
  const why = (s, track) => pickMatch(s, [track]).doubt;
  assert.equal(why(song('Pogo', 'No Worries', 260), t('No Worries - Live', 'Pogo', 260)), 'live');
  assert.equal(why(song('Kesha', 'Die Young (Nightcore Mix)', 154), t('Die Young', 'Kesha', 211)), 'speed');
  assert.equal(why(song('DragonForce', 'The Last Journey Home', 490), t('The Last Journey Home', 'DragonForce', 60)), 'short');
  assert.equal(why(song('OwataP', 'Paradichlorobenzene', 212), t('Paradichlorobenzene', 'Kagamine Len', 212)), 'artist');
  assert.equal(why(song('xi', 'Blue Zenith', 250), t('Blue Zenith', 'xi', 250)), undefined);
});

test('usa só buscas salvas e avisa quando falta alguma', () => {
  const s = song('xi', 'Blue Zenith', 250);
  const [first, second] = buildQueries(s);
  assert.equal(matchSaved(s, () => undefined), null);
  assert.equal(matchSaved(s, (q) => (q === first ? [t('Blue Zenith', 'xi', 250)] : undefined)).level, 'sure');
  assert.equal(matchSaved(s, (q) => (q === first ? [] : undefined)).retry, true);
  assert.equal(matchSaved(s, (q) => (q === second ? [] : [])).level, 'none');
});

test('entre TV e completa, prefere a completa', () => {
  const s = song('Aimer', 'Zankyosanka (TV Size)', 89);
  assert.equal(pickMatch(s, [t('Zankyosanka - TV Size', 'Aimer', 89), t('Zankyosanka', 'Aimer', 184)]).track.name, 'Zankyosanka');
});

test('faz uma busca por vez, e a segunda só quando a primeira não resolve', async () => {
  const s = song('xi', 'Blue Zenith', 250, { titleUnicode: 'ブルー' });
  const run = async (found) => {
    const cache = new Map();
    let calls = 0;
    const step = () => matchNext(s, async (q) => { calls++; cache.set(q, found); }, (q) => cache.get(q));
    const one = await step();
    const two = await step();
    return [calls, one.retry, two.level, two.retry];
  };
  assert.deepEqual(await run([t('Blue Zenith', 'xi', 250)]), [1, undefined, 'sure', undefined]);
  assert.deepEqual(await run([]), [2, true, 'none', undefined]);
});
