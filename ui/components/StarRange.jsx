import { cx } from '@haruhimemoe/ui';
import { useRef } from 'react';

// O filtro de estrelas da seleção de músicas do osu!lazer, com as mesmas cores e regras.
const MAX = 10;
const GAP = 0.1; // distância mínima entre as duas alças
const NUB = 36; // largura da alça em px, a mesma de --nub no CSS

const SPECTRUM = [
  [0, 0x4290fb], [1.25, 0x4fc0ff], [2, 0x4fffd5], [2.5, 0x7cff4f], [3.3, 0xf6f05c], [4.2, 0xff8068],
  [4.9, 0xff4e6f], [5.8, 0xc645b8], [6.7, 0x6563de], [7.7, 0x18158e], [9, 0x000000], [10, 0x000000],
];
const GREY = 0x444444;
const rgb = (hex) => [hex >> 16, (hex >> 8) & 255, hex & 255];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const css = (color) => `rgb(${color.map(Math.round).join(' ')})`;

function spectrumAt(stars) {
  const i = Math.max(1, SPECTRUM.findIndex(([at]) => stars <= at));
  const [from, a] = SPECTRUM[i - 1];
  const [to, b] = SPECTRUM[i];
  return mix(rgb(a), rgb(b), (stars - from) / (to - from));
}

// Perto do preto a alça sumiria na barra: de 7,5 a 8 ela passa para cinza.
const nubColor = (stars) => css(stars < 7.5 ? spectrumAt(stars) : mix(spectrumAt(stars), rgb(GREY), Math.min(1, (stars - 7.5) * 2)));
const textColor = (stars) => (stars < 6.5 ? 'rgb(0 0 0 / 0.75)' : '#ffd966');

const TRACK = `linear-gradient(to right, ${SPECTRUM.map(([at, hex]) => `${css(rgb(hex))} calc(var(--nub) / 2 + (100% - var(--nub)) * ${at / MAX})`).join(', ')})`;

const round = (n) => Math.round(n * 10) / 10;
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const text = (n) => n.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// `value` é [mínimo, máximo]; máximo 10 quer dizer sem limite.
export function StarRange({ value: [low, high], onChange, disabled }) {
  const root = useRef(null);
  const drag = useRef(null);

  // Uma alça empurra a outra quando se encontram.
  const move = (end, stars) => {
    const next = end === 'low' ? clamp(round(stars), 0, MAX - GAP) : clamp(round(stars), GAP, MAX);
    const range = end === 'low' ? [next, Math.max(high, round(next + GAP))] : [Math.min(low, round(next - GAP)), next];
    if (range[0] !== low || range[1] !== high) onChange(range);
  };

  const starsAt = (clientX) => {
    const box = root.current.getBoundingClientRect();
    return ((clientX - box.left - NUB / 2) / (box.width - NUB)) * MAX;
  };
  const onPointerDown = (event) => {
    if (disabled || event.button !== 0) return;
    const stars = starsAt(event.clientX);
    const end = stars > (low + high) / 2 ? 'high' : 'low';
    const current = end === 'low' ? low : high;
    const half = ((NUB / 2) / (root.current.offsetWidth - NUB)) * MAX;
    // Pegar a alça pela beirada não a faz pular; clicar na barra a leva até o clique.
    const offset = Math.abs(stars - current) <= half ? current - stars : 0;
    drag.current = { end, offset };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
    root.current.querySelector(`[data-end=${end}]`).focus({ focusVisible: false });
    move(end, stars + offset);
  };
  const onPointerMove = (event) => {
    if (drag.current) move(drag.current.end, starsAt(event.clientX) + drag.current.offset);
  };
  const drop = () => { drag.current = null; };
  const onDoubleClick = (event) => {
    if (!disabled) move(...(starsAt(event.clientX) > (low + high) / 2 ? ['high', MAX] : ['low', 0]));
  };

  const input = (end, stars, label) => (
    <input
      type="range" data-end={end} aria-label={label} min="0" max={MAX} step="0.1" value={stars} disabled={disabled}
      aria-valuetext={end === 'high' && stars === MAX ? 'No limit' : `${text(stars)} stars`}
      onChange={(e) => move(end, Number(e.target.value))}
    />
  );
  return (
    <div
      ref={root} className={cx('star-range', disabled && 'opacity-30')} style={{ '--low': low / MAX, '--high': high / MAX }}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={drop} onPointerCancel={drop} onDoubleClick={onDoubleClick}
    >
      {input('low', low, 'Minimum stars')}
      {input('high', high, 'Maximum stars')}
      <span aria-hidden="true" className="star-track" style={{ backgroundImage: TRACK }} />
      <span aria-hidden="true" className="star-frame" />
      <span aria-hidden="true" className="star-nub" data-nub="low" style={{ backgroundColor: nubColor(low), color: textColor(low) }}><b>{text(low)}</b></span>
      <span aria-hidden="true" className="star-nub" data-nub="high" style={{ backgroundColor: nubColor(high), color: high === MAX ? '#fff' : textColor(high) }}><b>{high === MAX ? '∞' : text(high)}</b></span>
    </div>
  );
}
