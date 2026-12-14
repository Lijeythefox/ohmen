import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { open, settle, visit } from "./browser.mjs";

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (name, other) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? other;
const { products } = await import("../src/data/products.js");
const pages = read("pages", ["/", ...products.map((p) => `/${p.slug}/`), "/seven/", "/checked/", "/404"].join(",")).split(",");
const out = path.resolve(web, read("out", "../docs/screenshots"));
const views = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844, scale: 2, phone: true } };
const wanted = read("views", "desktop,mobile").split(",");
const whole = read("whole", "yes") === "yes";
const script = read("js");
const TRIES = 4;
await mkdir(out, { recursive: true });

async function shoot(address, view, file) {
  const browser = await open();
  try {
    const { page, problems } = await visit(browser, address, views[view]);
    await settle(page);
    if (script) {
      await page.evaluate(script);
      await new Promise((done) => setTimeout(done, 1200));
    }
    await page.screenshot({ path: file, fullPage: whole, captureBeyondViewport: whole });
    return problems.filter((line) => !(address === "/404" && line.includes("404")));
  } finally {
    await browser.close().catch(() => {});
  }
}

for (const address of pages) {
  for (const view of wanted) {
    const name = (address.replace(/^\/|\/$/g, "").replace(/\//g, "_") || "home") + `_${view}.png`;
    for (let go = 1; go <= TRIES; go++) {
      try {
        const problems = await shoot(address, view, path.join(out, name));
        console.log(name, problems.length ? problems : "ok");
        if (problems.length) process.exitCode = 1;
        break;
      } catch (fault) {
        if (go === TRIES) throw fault;
      }
    }
  }
}
