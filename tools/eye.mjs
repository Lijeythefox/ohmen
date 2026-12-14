import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const made = await sharp(path.resolve(web, "../renders/eye/eye.png")).resize(1600).webp({ quality: 80, alphaQuality: 90 }).toFile(path.join(web, "public/eye.webp"));
console.log(`eye.webp ${Math.round(made.size / 1024)} KB`);
