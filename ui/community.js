// Capas com referências da comunidade do osu!. São desenhos próprios, sem imagens do jogo nem de pessoas.
import { background, box, circle, dice, glow, MIDDLE, SIZE, triangles, write } from './paint.js';

const RED = '#ff6666'; // a cor dos mods que aumentam a dificuldade no osu!lazer
const PURPLE = '#8c66ff'; // e a dos mods de conversão

export const COMMUNITY = [
  { name: '727', about: 'The 727pp score that Cookiezi set on Blue Zenith', draw: score727 },
  { name: 'WYSI', about: 'When you see it: pointing at the screen because of a 727', draw: wysi },
  { name: '7:27', about: 'The best time of the day', draw: clock727 },
  { name: 'Flight 727', about: 'Yes, it is also an airplane', draw: flight727 },
  { name: 'Choke', about: 'Losing the combo right at the end', draw: choke },
  { name: 'FREEDOM DiVE', about: 'The first 800pp score, set by Cookiezi with HDHR', draw: freedomDive },
  { name: '1x100', about: 'So close to an SS', draw: oneHundred },
  { name: 'SS', about: '100% accuracy', draw: rankSS },
  { name: 'HDHRDT', about: 'Hidden, Hard Rock and Double Time', draw: mods },
  { name: 'Z X', about: 'The two keys that suffer the most', draw: keys },
  { name: 'Click the circles', about: 'How hard can it be?', draw: clickCircles },
  { name: 'pls enjoy game', about: 'A classic answer in the osu! community', draw: enjoyGame },
  { name: 'Cursor dance', about: 'Auto showing off between the notes', draw: cursorDance },
];

// Colunas de luz azul, iguais dos dois lados.
function blueRain(ctx) {
  background(ctx, '#0a0f3c', '#1a1466');
  const random = dice(727);
  for (let i = 0; i < 130; i++) {
    const edge = random() ** 1.5 * MIDDLE;
    const w = 3 + random() * 16;
    const h = 40 + random() * 230;
    const y = random() < 0.5 ? random() * 200 - 60 : SIZE - h - random() * 200 + 60;
    const fill = ctx.createLinearGradient(0, y, 0, y + h);
    const color = random() < 0.5 ? '40 190 230' : '50 80 255';
    fill.addColorStop(0, `rgb(${color} / 0)`);
    fill.addColorStop(1, `rgb(${color} / ${0.15 + random() * 0.45})`);
    ctx.fillStyle = fill;
    ctx.fillRect(edge, y, w, h);
    ctx.fillRect(SIZE - edge - w, y, w, h);
  }
}

function pill(ctx, text, x, y, w, color, ink = '#1c1719') {
  box(ctx, x - w / 2, y - 27, w, 54, 27, color);
  write(ctx, text, x, y + 12, 34, ink);
}

function score727(ctx) {
  blueRain(ctx);
  glow(ctx, '#66ccff', 60, () => write(ctx, '727', MIDDLE, 398, 330, '#fff', { spacing: -12 }));
  glow(ctx, '#66ccff', 24, () => write(ctx, 'pp', 548, 474, 84, '#99eeff'));
  pill(ctx, 'HR', 96, 448, 88, RED);
}

function hexagon(ctx, x, y, r, tilt = 0) {
  const at = (i) => [x + r * Math.sin((i * Math.PI) / 3 + tilt), y - r * Math.cos((i * Math.PI) / 3 + tilt)];
  const [ax, ay] = at(0);
  const [bx, by] = at(1);
  ctx.beginPath();
  ctx.moveTo((ax + bx) / 2, (ay + by) / 2);
  for (let i = 1; i <= 6; i++) {
    const [cx, cy] = at(i);
    const [nx, ny] = at(i + 1);
    ctx.arcTo(cx, cy, (cx + nx) / 2, (cy + ny) / 2, r * 0.24);
  }
  ctx.closePath();
}

function modBadge(ctx, x, y, r, color, tilt) {
  glow(ctx, 'rgb(255 255 255 / 0.75)', r * 0.22, () => {
    hexagon(ctx, x, y, r, tilt);
    ctx.fillStyle = '#f6f4fa';
    ctx.fill();
  });
  hexagon(ctx, x, y, r * 0.84, tilt);
  ctx.fillStyle = color;
  ctx.fill();
}

// Mão apontando para a esquerda, em um quadro de 100 por 60.
function hand(ctx, ink) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#fff';
  ctx.fillStyle = '#fff';
  // indicador
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(6, 16);
  ctx.lineTo(48, 17);
  ctx.stroke();
  // costas da mão e pulso
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(44, 14.500);
  ctx.lineTo(56, 13);
  ctx.lineTo(74, 21);
  ctx.lineTo(97, 21);
  ctx.lineTo(97, 47);
  ctx.lineTo(76, 47);
  ctx.lineTo(64, 53);
  ctx.lineTo(44, 50);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // dedos dobrados
  for (const [x, y, end] of [[37, 28, 52], [38, 38.500, 52], [42, 48.500, 54]]) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 12.500;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(end, y);
    ctx.stroke();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 9;
    ctx.stroke();
  }
  // polegar
  ctx.strokeStyle = ink;
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(62, 25);
  ctx.lineTo(45, 30);
  ctx.stroke();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 9.500;
  ctx.stroke();
}

function wysi(ctx) {
  blueRain(ctx);
  ctx.globalAlpha = 0.45;
  modBadge(ctx, 70, 280, 130, '#5b3fb0', 0.12);
  modBadge(ctx, 570, 280, 130, '#5b3fb0', 0.12);
  ctx.globalAlpha = 1;
  modBadge(ctx, MIDDLE, 280, 236, PURPLE, 0.12);
  ctx.save();
  ctx.translate(166, 178);
  ctx.rotate(0.1);
  ctx.scale(3.15, 3.15);
  hand(ctx, PURPLE);
  ctx.restore();
  glow(ctx, '#000', 18, () => write(ctx, 'WHEN YOU SEE IT', MIDDLE, 598, 62));
}

// Algarismos de relógio digital: quais das sete barras acendem.
const BARS = { 7: 'abc', 2: 'abged' };
function digit(ctx, n, x, y, w, h) {
  const t = 24;
  const m = h / 2;
  const across = (cy) => [[t / 2 + 3, cy], [t + 3, cy - t / 2], [w - t - 3, cy - t / 2], [w - t / 2 - 3, cy], [w - t - 3, cy + t / 2], [t + 3, cy + t / 2]];
  const down = (cx, from, to) => [[cx, from + 3], [cx + t / 2, from + t / 2 + 3], [cx + t / 2, to - t / 2 - 3], [cx, to - 3], [cx - t / 2, to - t / 2 - 3], [cx - t / 2, from + t / 2 + 3]];
  const shapes = {
    a: across(t / 2), g: across(m), d: across(h - t / 2),
    f: down(t / 2, t / 2, m), b: down(w - t / 2, t / 2, m), e: down(t / 2, m, h - t / 2), c: down(w - t / 2, m, h - t / 2),
  };
  for (const [bar, points] of Object.entries(shapes)) {
    const on = BARS[n].includes(bar);
    ctx.beginPath();
    for (const [px, py] of points) ctx.lineTo(x + px, y + py);
    ctx.closePath();
    ctx.fillStyle = on ? '#ff5a7d' : 'rgb(255 90 125 / 0.07)';
    if (on) glow(ctx, '#ff2f5f', 26, () => ctx.fill());
    else ctx.fill();
  }
}

function clock727(ctx) {
  background(ctx, '#33131f', '#14080d');
  box(ctx, 120, 455, 70, 60, 12, '#2b2126');
  box(ctx, 450, 455, 70, 60, 12, '#2b2126');
  glow(ctx, 'rgb(0 0 0 / 0.7)', 40, () => box(ctx, 46, 160, 548, 324, 46, '#3a2d33'));
  box(ctx, 74, 188, 492, 268, 26, '#0d0709');
  digit(ctx, 7, 100, 226, 116, 190);
  digit(ctx, 2, 282, 226, 116, 190);
  digit(ctx, 7, 422, 226, 116, 190);
  for (const y of [282, 360]) glow(ctx, '#ff2f5f', 26, () => { box(ctx, 237, y - 12, 24, 24, 5, '#ff5a7d'); });
  write(ctx, 'WYSI', 104, 216, 22, '#8c5a68', { align: 'left' });
}

function flight727(ctx) {
  triangles(ctx, ['#4fb8ff', '#2255c4']);
  ctx.save();
  ctx.translate(MIDDLE, MIDDLE);
  ctx.rotate(-0.1);
  glow(ctx, 'rgb(0 0 0 / 0.45)', 40, () => box(ctx, -270, -190, 540, 384, 30, '#fff'));
  ctx.beginPath();
  ctx.roundRect(-270, -190, 540, 76, [30, 30, 0, 0]);
  ctx.fillStyle = '#ff66ab';
  ctx.fill();
  write(ctx, 'BOARDING PASS', -240, -139, 34, '#fff', { align: 'left' });
  // avião
  ctx.save();
  ctx.translate(214, -152);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  for (const [x, y] of [[0, -28], [5, -20], [5, -7], [27, 8], [27, 14], [5, 8], [4, 19], [11, 25], [11, 29], [0, 26], [-11, 29], [-11, 25], [-4, 19], [-5, 8], [-27, 14], [-27, 8], [-5, -7], [-5, -20]]) ctx.lineTo(x, y);
  ctx.fill();
  ctx.restore();
  const field = (label, value, x, y, size = 58) => {
    write(ctx, label, x, y, 22, '#8a8f9c', { align: 'left', weight: 800 });
    write(ctx, value, x, y + size * 0.92, size, '#1d2333', { align: 'left' });
  };
  field('FLIGHT', '727', -240, -66, 124);
  field('GATE', 'HR', 30, -66);
  field('SEAT', '7B', 30, 40);
  field('TO', '727pp', -240, 98, 64);
  ctx.setLineDash([8, 10]);
  ctx.strokeStyle = '#c5c9d3';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(140, -100);
  ctx.lineTo(140, 180);
  ctx.stroke();
  ctx.setLineDash([]);
  const random = dice(7270);
  for (let y = -88; y < 158;) {
    const h = 3 + random() * 9;
    ctx.fillStyle = '#1d2333';
    ctx.fillRect(170, y, 70, h);
    y += h + 3 + random() * 6;
  }
  ctx.restore();
}

function choke(ctx) {
  background(ctx, '#2a1020', '#0d0709');
  const total = 11;
  for (let i = 0; i < total; i++) {
    const t = i / total;
    circle(ctx, 66 + t * 470, 214 - Math.sin(t * Math.PI * 2) * 92, 46, `hsl(${325 + t * 30} 85% ${45 + t * 18}%)`);
  }
  glow(ctx, '#ed1121', 40, () => {
    ctx.strokeStyle = '#ff3b4a';
    ctx.lineWidth = 30;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(512, 170);
    ctx.lineTo(592, 250);
    ctx.moveTo(592, 170);
    ctx.lineTo(512, 250);
    ctx.stroke();
  });
  write(ctx, 'CHOKE', MIDDLE, 490, 172, '#fff', { spacing: -4 });
  write(ctx, '99% of the map, 1 miss', MIDDLE, 556, 42, '#ff9db0', { weight: 800 });
}

function freedomDive(ctx) {
  background(ctx, '#ffd7ec', '#5b8dff');
  ctx.save();
  ctx.translate(MIDDLE, 250);
  for (let i = 0; i < 28; i++) {
    ctx.rotate((Math.PI * 2) / 28);
    ctx.fillStyle = i % 2 ? 'rgb(255 255 255 / 0.3)' : 'rgb(255 255 255 / 0.1)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-52, -640);
    ctx.lineTo(52, -640);
    ctx.fill();
  }
  ctx.restore();
  // Uma sequência que mergulha do alto até o centro.
  const total = 34;
  for (let i = 0; i < total; i++) {
    const t = (1 - Math.sqrt(1 - (1.72 * 0.57 * i) / (total - 1))) / 0.86; // distância igual entre os círculos
    const turn = t * Math.PI * 3.4 - 0.4;
    const reach = 258 * (1 - t * 0.86);
    circle(ctx, MIDDLE + Math.cos(turn) * reach, 226 + Math.sin(turn) * reach * 0.76, 40 - t * 22, i % 4 === 0 ? '#ff66ab' : '#3f6df2');
  }
  glow(ctx, 'rgb(20 30 110 / 0.8)', 26, () => {
    write(ctx, 'FREEDOM DiVE', MIDDLE, 540, 80, '#fff', { spacing: -1 });
    write(ctx, 'HDHR   99.83%   800pp', MIDDLE, 596, 44, '#fff', { weight: 800 });
  });
}

function oneHundred(ctx) {
  background(ctx, '#17222e', '#0c1218');
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 5; col++) {
      const x = 64 + col * 128;
      const y = 78 + row * 90;
      if (row === 4 && col === 3) glow(ctx, '#88ff33', 40, () => write(ctx, '100', x, y + 6, 74, '#a6f04f'));
      else write(ctx, '300', x, y, 56, 'rgb(102 204 255 / 0.55)');
    }
  }
}

function rankSS(ctx) {
  triangles(ctx, ['#4a3410', '#161007']);
  for (const [size, blur] of [[470, 90], [470, 30]]) glow(ctx, '#ffac12', blur, () => write(ctx, 'SS', MIDDLE - 8, 448, size, '#ffcc22', { spacing: -36 }));
  const shine = ctx.createLinearGradient(0, 130, 0, 460);
  shine.addColorStop(0, '#fff7d0');
  shine.addColorStop(0.5, '#ffcc22');
  shine.addColorStop(1, '#ff9a12');
  write(ctx, 'SS', MIDDLE - 8, 448, 470, shine, { spacing: -36 });
  write(ctx, '100.00%', MIDDLE, 572, 72, '#ffe9a8');
}

function mods(ctx) {
  triangles(ctx, ['#4b2030', '#170a10']);
  for (const [text, x, y] of [['HD', 184, 222], ['HR', 456, 222], ['DT', 320, 442]]) {
    modBadge(ctx, x, y, 142, RED, 0);
    write(ctx, text, x, y + 40, 112, '#4a1218', { spacing: -2 });
  }
}

function keys(ctx) {
  background(ctx, '#ff66ab', '#7d2f86');
  const key = (text, x, down, color) => {
    const y = 200 + (down ? 34 : 0);
    box(ctx, x, 222, 236, 270, 40, 'rgb(40 8 40 / 0.55)');
    box(ctx, x, y, 236, down ? 246 : 270, 40, down ? '#cfc3cc' : '#d9d0d8');
    glow(ctx, down ? color : 'transparent', 60, () => box(ctx, x + 14, y + 8, 208, 208, 30, down ? color : '#fff'));
    write(ctx, text, x + 118, y + 160, 144, down ? '#fff' : '#3a2430');
  };
  key('Z', 68, true, '#ff3f94');
  key('X', 336, false);
}

function clickCircles(ctx) {
  triangles(ctx, ['#ff66ab', '#b8336f']);
  circle(ctx, 486, 158, 84, '#4fb8ff');
  write(ctx, '1', 486, 188, 86);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(486, 158, 122, 0, Math.PI * 2);
  ctx.stroke();
  const line = (text, y) => write(ctx, text, 46, y, 134, '#fff', { align: 'left', spacing: -3 });
  glow(ctx, 'rgb(90 10 50 / 0.6)', 24, () => {
    line('click', 290);
    line('the', 420);
    line('circles', 550);
  });
  // cursor
  glow(ctx, '#ffdd55', 34, () => circle(ctx, 522, 196, 24, '#ffcc22'));
}

function enjoyGame(ctx) {
  triangles(ctx, ['#a779ff', '#4b2aa8']);
  glow(ctx, 'rgb(20 0 70 / 0.5)', 36, () => {
    box(ctx, 56, 130, 528, 330, 56, '#fff');
    ctx.beginPath();
    ctx.moveTo(140, 440);
    ctx.lineTo(128, 550);
    ctx.lineTo(262, 450);
    ctx.fill();
  });
  box(ctx, 56, 130, 528, 330, 56, '#fff');
  write(ctx, 'pls enjoy', MIDDLE, 276, 112, '#3a2380', { spacing: -3 });
  write(ctx, 'game', MIDDLE, 392, 132, '#ff66ab', { spacing: -3 });
}

function cursorDance(ctx) {
  background(ctx, '#1d1038', '#06040c');
  const at = (t) => [MIDDLE + Math.sin(t * 2) * 232, MIDDLE + Math.sin(t * 3 + 0.5) * 232];
  const end = Math.PI * 1.93;
  const steps = 620;
  ctx.lineCap = 'round';
  glow(ctx, '#8c66ff', 18, () => {
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      ctx.strokeStyle = `hsl(${190 + t * 145} 100% ${45 + t * 25}%)`;
      ctx.lineWidth = 3 + t * 17;
      ctx.beginPath();
      ctx.moveTo(...at(((i - 1) / steps) * end));
      ctx.lineTo(...at(t * end));
      ctx.stroke();
    }
  });
  for (const [t, color] of [[0.78, '#4fb8ff'], [2.36, '#8c66ff'], [3.93, '#ff66ab'], [5.5, '#ffcc22']]) circle(ctx, ...at(t), 46, color);
  glow(ctx, '#fff', 50, () => circle(ctx, ...at(end), 28, '#ff9fcb'));
}
