// Capas para a playlist: desenhos prontos, fundos de mapas e imagens da pessoa, sempre em JPEG quadrado.
import { background, circle, SIZE, triangles } from './paint.js';

const MAX_LENGTH = 250_000; // o Spotify aceita até 256 KB, já em base64

export const DESIGNS = [
  { name: 'Pink triangles', draw: triangles, colors: ['#ff66ab', '#b8336f'] },
  { name: 'Purple stream', draw: stream, colors: ['#2a1a4a', '#7d4dff'] },
  { name: 'Blue triangles', draw: triangles, colors: ['#4fb8ff', '#2255c4'] },
  { name: 'Pink hit circle', draw: hitCircle, colors: ['#33131f', '#ff66ab'] },
  { name: 'Orange stream', draw: stream, colors: ['#3a1512', '#ff8a3d'] },
  { name: 'Green triangles', draw: triangles, colors: ['#52d38a', '#137a5b'] },
  { name: 'Blue hit circle', draw: hitCircle, colors: ['#0f2038', '#4fb8ff'] },
  { name: 'Dark triangles', draw: triangles, colors: ['#4a3b42', '#1c1719'] },
  { name: 'Yellow spinner', draw: spinner, colors: ['#33270a', '#ffcc22'] },
  { name: 'Purple triangles', draw: triangles, colors: ['#a779ff', '#4b2aa8'] },
  { name: 'Green spinner', draw: spinner, colors: ['#0c2a26', '#3fe0b0'] },
];

function hitCircle(ctx, [dark, color]) {
  background(ctx, color, dark);
  ctx.fillStyle = 'rgb(0 0 0 / 0.35)';
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.lineWidth = 12;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.arc(SIZE / 2, SIZE / 2, 258, 0, Math.PI * 2);
  ctx.stroke();
  circle(ctx, SIZE / 2, SIZE / 2, 170, color);
  // A nota musical no lugar do número do combo.
  ctx.fillStyle = '#fff';
  for (const x of [262, 372]) {
    ctx.beginPath();
    ctx.ellipse(x, 388, 36, 28, -0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillRect(280, 236, 16, 152);
  ctx.fillRect(390, 216, 16, 172);
  ctx.beginPath();
  ctx.moveTo(280, 236);
  ctx.lineTo(406, 212);
  ctx.lineTo(406, 254);
  ctx.lineTo(280, 278);
  ctx.fill();
}

function stream(ctx, [dark, color]) {
  background(ctx, dark, '#0d0a10');
  for (let i = 0; i < 13; i++) {
    const t = i / 12;
    ctx.globalAlpha = 0.25 + 0.75 * t;
    circle(ctx, 70 + t * 480, SIZE / 2 + Math.sin(t * Math.PI * 1.7) * -175, 48 + t * 22, color);
  }
  ctx.globalAlpha = 1;
}

function spinner(ctx, [dark, color]) {
  background(ctx, dark, '#0b0b0b');
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const turn = i * 1.15;
    ctx.globalAlpha = 1 - i * 0.13;
    ctx.lineWidth = 26 - i * 3;
    ctx.beginPath();
    ctx.arc(SIZE / 2, SIZE / 2, 60 + i * 42, turn, turn + Math.PI * 1.45);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  circle(ctx, SIZE / 2, SIZE / 2, 22, color);
}

function newCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

const pictures = new Map();
// Algumas capas têm texto, e o canvas não espera a fonte carregar.
export const loadFont = () => document.fonts.load('900 100px "Nunito Variable"').catch(() => {});

export function designImage(design) {
  if (!pictures.has(design)) {
    const canvas = newCanvas(SIZE);
    design.draw(canvas.getContext('2d'), design.colors);
    pictures.set(design, toJpeg(canvas));
  }
  return pictures.get(design);
}

// Baixa a qualidade, e por fim o tamanho, até caber no limite.
function toJpeg(canvas) {
  for (const quality of [0.92, 0.82, 0.7, 0.55]) {
    const url = canvas.toDataURL('image/jpeg', quality);
    if (url.length <= MAX_LENGTH) return url;
  }
  const small = newCanvas(400);
  small.getContext('2d').drawImage(canvas, 0, 0, 400, 400);
  return small.toDataURL('image/jpeg', 0.6);
}

// Recorta o quadrado do meio.
export async function squareImage(blob) {
  const image = await createImageBitmap(blob).catch(() => { throw new Error('This file could not be opened as an image. Try a JPG or PNG.'); });
  const side = Math.min(image.width, image.height);
  const canvas = newCanvas(SIZE);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1c1719'; // o JPEG não tem transparência
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  image.close();
  return toJpeg(canvas);
}

export async function mapImage(setId) {
  const res = await fetch(`/api/cover?set=${setId}`);
  if (!res.ok) throw new Error((await res.json()).error);
  return squareImage(await res.blob());
}
