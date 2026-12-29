// Peças usadas nos desenhos das capas. Tudo é desenhado em um quadrado de SIZE por SIZE.
export const SIZE = 640;
export const MIDDLE = SIZE / 2;

// Sorteio que dá sempre o mesmo desenho.
export function dice(seed) {
  let n = seed;
  return () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
}

export function background(ctx, from, to) {
  const fill = ctx.createLinearGradient(0, 0, 0, SIZE);
  fill.addColorStop(0, from);
  fill.addColorStop(1, to);
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, SIZE, SIZE);
}

export function triangles(ctx, [from, to]) {
  background(ctx, from, to);
  const random = dice(Number.parseInt(from.slice(1), 16));
  for (let i = 0; i < 46; i++) {
    const side = 60 + random() ** 2 * 300;
    const x = random() * SIZE;
    const y = random() * (SIZE + 160) - 60;
    ctx.fillStyle = random() < 0.5 ? `rgb(255 255 255 / ${0.04 + random() * 0.12})` : `rgb(0 0 0 / ${0.04 + random() * 0.12})`;
    ctx.beginPath();
    ctx.moveTo(x, y - side * 0.5);
    ctx.lineTo(x + side / 2, y + side * 0.366);
    ctx.lineTo(x - side / 2, y + side * 0.366);
    ctx.fill();
  }
}

export function circle(ctx, x, y, r, color) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = r * 0.14;
  ctx.strokeStyle = '#fff';
  ctx.stroke();
}

export function box(ctx, x, y, w, h, r, color) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = color;
  ctx.fill();
}

// O que for desenhado dentro de `draw` ganha um brilho em volta.
export function glow(ctx, color, size, draw) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = size;
  draw();
  ctx.restore();
}

export function write(ctx, text, x, y, size, color = '#fff', { align = 'center', weight = 900, spacing = 0 } = {}) {
  ctx.font = `${weight} ${size}px "Nunito Variable", "Segoe UI", sans-serif`;
  ctx.letterSpacing = `${spacing}px`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.letterSpacing = '0px';
}
