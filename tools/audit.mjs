import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { gzipSync } from "node:zlib";
import path from "node:path";
import { fileURLToPath } from "node:url";
import lighthouse, { desktopConfig } from "lighthouse";
import { open } from "./browser.mjs";

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(web, "dist"), out = path.resolve(web, "../docs/audit");
const { products } = await import("../src/data/products.js");
const pages = ["/", ...products.map((p) => `/${p.slug}/`), "/seven/", "/checked/"];
const KINDS = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff": "font/woff", ".woff2": "font/woff2", ".glb": "model/gltf-binary", ".wasm": "application/wasm" };
const SQUASH = new Set([".html", ".css", ".js", ".json", ".svg", ".wasm"]);
const PORT = 4332, SITE = `http://localhost:${PORT}`;

const server = createServer(async (request, answer) => {
  const address = decodeURIComponent(new URL(request.url, SITE).pathname);
  const file = path.normalize(path.join(dist, address.endsWith("/") ? `${address}index.html` : address));
  if (!file.startsWith(dist)) return answer.writeHead(403).end();
  try {
    let body = await readFile(file);
    const kind = path.extname(file);
    const headers = { "Content-Type": KINDS[kind] ?? "application/octet-stream", "Cache-Control": "public, max-age=31536000" };
    if (SQUASH.has(kind)) [body, headers["Content-Encoding"]] = [gzipSync(body), "gzip"];
    answer.writeHead(200, headers).end(body);
  } catch {
    answer.writeHead(404, { "Content-Type": "text/html" }).end(await readFile(path.join(dist, "404.html")));
  }
}).listen(PORT);

await mkdir(out, { recursive: true });
const rows = [], notes = [];
const axe = await readFile(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

for (const address of pages) {
  for (const form of ["mobile", "desktop"]) {
    const browser = await open();
    const port = Number(new URL(browser.wsEndpoint()).port);
    const { lhr } = await lighthouse(SITE + address, { port, logLevel: "error", output: "json" }, form === "desktop" ? desktopConfig : undefined);
    const score = (name) => Math.round(lhr.categories[name].score * 100);
    const items = lhr.audits["network-requests"].details.items;
    const size = (pick) => Math.round(items.filter(pick).reduce((sum, item) => sum + item.transferSize, 0) / 1024);
    const heavy = (item) => /\.glb|poses\.json/.test(item.url);
    rows.push({
      page: address, form, performance: score("performance"), accessibility: score("accessibility"), practices: score("best-practices"), seo: score("seo"),
      "first paint s": (lhr.audits["first-contentful-paint"].numericValue / 1000).toFixed(1),
      "biggest paint s": (lhr.audits["largest-contentful-paint"].numericValue / 1000).toFixed(1),
      "blocked ms": Math.round(lhr.audits["total-blocking-time"].numericValue),
      shift: lhr.audits["cumulative-layout-shift"].numericValue.toFixed(3),
      "page KB": size((item) => !heavy(item)), "models KB": size(heavy),
    });
    for (const audit of Object.values(lhr.audits)) {
      const matters = lhr.categories.accessibility.auditRefs.concat(lhr.categories["best-practices"].auditRefs, lhr.categories.seo.auditRefs).some((ref) => ref.id === audit.id && ref.weight > 0);
      if (matters && audit.score !== null && audit.score < 1) notes.push(`${address} ${form}: ${audit.title}`);
    }
    await browser.close();
  }
  for (const [form, size] of Object.entries({ mobile: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } })) {
    const browser = await open();
    const page = await browser.newPage();
    await page.setViewport(size);
    await page.goto(SITE + address, { waitUntil: "load" });
    await page.evaluate(axe);
    const found = await page.evaluate(() => window.axe.run({ runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] }).then((r) => r.violations.map((v) => ({ id: v.id, help: v.help, where: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) }))));
    const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    for (const fault of found) notes.push(`${address} ${form} axe: ${fault.help} (${fault.where.join(", ")})`);
    if (wide) notes.push(`${address} ${form}: the page scrolls sideways`);
    await browser.close();
  }
  console.log(address, "done");
}
server.close();
console.table(rows);
console.log(notes.length ? notes.join("\n") : "No accessibility, best practice or SEO faults.");
await writeFile(path.join(out, "results.json"), JSON.stringify({ rows, notes }, null, 1));
const heads = Object.keys(rows[0]);
await writeFile(path.join(out, "results.md"), `# Speed and accessibility results\n\nMeasured on the finished build with Lighthouse and axe. Mobile is Lighthouse's simulated mid-range phone on slow 4G. On a phone the 3D waits for the first touch or scroll, so the mobile speed scores and sizes don't include it.\n\n| ${heads.join(" | ")} |\n|${heads.map(() => "---").join("|")}|\n${rows.map((row) => `| ${heads.map((h) => row[h]).join(" | ")} |`).join("\n")}\n\n${notes.length ? notes.map((n) => `- ${n}`).join("\n") : "No accessibility, best practice or SEO faults found."}\n`);
