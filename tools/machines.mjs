import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { family, machines } from "../src/data/machines.js";

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const from = path.resolve(web, "../new-products/_render");
const to = path.join(web, "public/machines");
await mkdir(to, { recursive: true });
const files = [family, ...machines.flatMap((machine) => machine.pictures)].map((picture) => picture.file);
for (const file of files) {
  const made = await sharp(path.join(from, `${file}.png`)).resize(1800).webp({ quality: 80 }).toFile(path.join(to, `${file}.webp`));
  console.log(`${file}.webp ${made.width}x${made.height} ${Math.round(made.size / 1024)} KB`);
}
