import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const WIDE = 1920, HIGH = 1200;
const GREY = [77, 77, 76];
const CONTRAST = 5, ROCK = 2.6;
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public/concrete.webp");
let seed = 44;
const random = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
const between = (low, high) => low + random() * (high - low);
const soft = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const wrap = (value, size) => ((value % size) + size) % size;

function noise(across, down) {
  const turns = Float32Array.from({ length: across * down }, () => random() * Math.PI * 2);
  const lean = (i, j, x, y) => {
    const turn = turns[wrap(j, down) * across + wrap(i, across)];
    return Math.cos(turn) * x + Math.sin(turn) * y;
  };
  return (u, v) => {
    const x = u * across, y = v * down, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = soft(a), t = soft(b);
    const top = lean(i, j, a, b) * (1 - s) + lean(i + 1, j, a - 1, b) * s;
    const low = lean(i, j + 1, a, b - 1) * (1 - s) + lean(i + 1, j + 1, a - 1, b - 1) * s;
    return (top * (1 - t) + low * t) * 1.5;
  };
}

function cloud(across, down, layers, fade = 0.55) {
  const parts = Array.from({ length: layers }, (_, i) => [noise(across * 2 ** i, down * 2 ** i), fade ** i]);
  return (u, v) => parts.reduce((sum, [read, strength]) => sum + read(u, v) * strength, 0);
}

const body = cloud(8, 5, 8, 0.68), rock = cloud(26, 16, 5, 0.6);
const tone = new Float32Array(WIDE * HIGH), pixels = Buffer.alloc(WIDE * HIGH * 3);
for (let y = 0; y < HIGH; y++) for (let x = 0; x < WIDE; x++) tone[y * WIDE + x] = body(x / WIDE, y / HIGH);
const bumps = tone.map((_, at) => -Math.abs(rock((at % WIDE) / WIDE, Math.floor(at / WIDE) / HIGH)));
const slope = bumps.map((_, at) => {
  const x = at % WIDE, y = Math.floor(at / WIDE), height = (i, j) => bumps[wrap(y + j, HIGH) * WIDE + wrap(x + i, WIDE)];
  return height(1, 1) - height(-1, -1);
});
const steep = Math.sqrt(slope.reduce((sum, value) => sum + value * value, 0) / slope.length);
const mean = tone.reduce((sum, value) => sum + value, 0) / tone.length;
const spread = Math.sqrt(tone.reduce((sum, value) => sum + (value - mean) ** 2, 0) / tone.length);
for (let at = 0; at < tone.length; at++) tone[at] = ((tone[at] - mean) / spread) * CONTRAST + (slope[at] / steep) * ROCK + between(-2.5, 2.5);

for (let i = 0; i < 330; i++) {
  const cx = random() * WIDE, cy = random() * HIGH, r = 0.7 + random() ** 6 * 4.2, squash = between(0.75, 1.25), reach = Math.ceil(r * 1.6) + 2;
  for (let dy = -reach; dy <= reach; dy++) {
    for (let dx = -reach; dx <= reach; dx++) {
      const far = Math.hypot(dx, dy * squash);
      if (far > r + 1) continue;
      tone[wrap(Math.round(cy + dy), HIGH) * WIDE + wrap(Math.round(cx + dx), WIDE)] += Math.min(1, r + 1 - far) * (((dx + dy) / r) * 13 - 21);
    }
  }
}

tone.forEach((value, at) => {
  for (let c = 0; c < 3; c++) pixels[at * 3 + c] = Math.max(0, Math.round(GREY[c] + value));
});

const made = await sharp(pixels, { raw: { width: WIDE, height: HIGH, channels: 3 } }).webp({ quality: 80, effort: 6 }).toFile(out);
console.log(`concrete.webp ${Math.round(made.size / 1024)} KB`);
