import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { open, settle, visit } from "./browser.mjs";

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(web, "public/posters");
const { products } = await import("../src/data/products.js");
await mkdir(out, { recursive: true });
const browser = await open();

async function grab(address, selector, name, width, quality = 82) {
  const { page, problems } = await visit(browser, address, { width: 1440, height: 1000, scale: 2 });
  await settle(page);
  const frame = await page.$(selector);
  await page.evaluate((s) => {
    document.documentElement.style.background = document.body.style.background = "transparent";
    document.querySelectorAll("body *").forEach((item) => {
      if (!item.closest(s) && !item.querySelector(s)) item.style.visibility = "hidden";
      else item.style.background = "transparent";
    });
    document.querySelector(`${s} .poster`)?.remove();
  }, selector);
  const picture = await frame.screenshot({ omitBackground: true });
  const result = await sharp(picture).resize({ width }).webp({ quality, alphaQuality: 80 }).toFile(path.join(out, `${name}.webp`));
  console.log(name, `${Math.round(result.size / 1024)} KB`, `${result.width} × ${result.height}`, problems.filter((p) => !p.includes("/posters/")));
  await page.close();
}

for (const product of products) await grab(`/${product.slug}/`, "[data-view]", product.code, 720);
await grab("/seven/", "[data-bunch]", "bunch", 1100);

const ROOM = 0.12;
const { page } = await visit(browser, "/seven/", { width: 2000, height: 1000, scale: 2 });
await page.addStyleTag({ content: "[data-tray] ul { gap: 10rem !important }" });
await settle(page);
const spots = await page.evaluate((share) => {
  document.documentElement.style.background = document.body.style.background = "transparent";
  document.querySelectorAll("body *").forEach((item) => {
    if (!item.matches("[data-tray] canvas") && !item.querySelector("[data-tray] canvas")) item.style.visibility = "hidden";
    else item.style.background = "transparent";
  });
  document.querySelector("[data-tray] canvas").style.visibility = "visible";
  return [...document.querySelectorAll("[data-tray] li[data-code]")].map((cell) => {
    const area = cell.querySelector("[data-spot]").getBoundingClientRect();
    const room = area.width * share;
    return { code: cell.dataset.code, clip: { x: area.left + scrollX - room, y: area.top + scrollY - room, width: area.width + room * 2, height: area.height + room * 2 } };
  });
}, ROOM);
const flats = [];
for (const { code, clip } of spots) flats.push({ code, picture: await page.screenshot({ clip, omitBackground: true, captureBeyondViewport: true }) });
for (const { code, picture } of flats) {
  const result = await sharp(picture).resize({ width: Math.round(560 * (1 + ROOM * 2)) }).webp({ quality: 80, alphaQuality: 80 }).toFile(path.join(out, `${code}_flat.webp`));
  console.log(`${code}_flat`, `${Math.round(result.size / 1024)} KB`);
}
await browser.close();
