import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { open, visit } from "./browser.mjs";

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.resolve(web, "../renders/checks");
const boards = JSON.parse(await readFile(path.join(web, "src/data/boards.json"), "utf8"));
const LIMIT = 3;
await mkdir(out, { recursive: true });

const browser = await open();
const { page, problems } = await visit(browser, "/lab/models/", { width: 1540, height: 1300 });
await page.waitForFunction(() => window.report, { timeout: 120000 });
const report = await page.evaluate(() => window.report);
const faults = problems.filter((line) => !line.includes("favicon"));
for (const row of report) {
  const wanted = boards[row.file.split(/[_.]/)[0]]?.parts.filter((part) => part.fitted).map((part) => part.ref).sort();
  if (wanted) {
    const missing = wanted.filter((ref) => !row.refs.includes(ref)), extra = row.refs.filter((ref) => !wanted.includes(ref));
    row.parts = `${row.refs.length}/${wanted.length}`;
    if (missing.length || extra.length) faults.push(`${row.file}: missing ${missing} extra ${extra}`);
  }
  if (row.megabytes > LIMIT) faults.push(`${row.file} is ${row.megabytes} MB`);
}
console.table(report.map(({ file, megabytes, parts, meshes, shapes, triangles, materials }) => ({ file, megabytes, parts, meshes, shapes, triangles, materials: materials.length })));
await page.screenshot({ path: path.join(out, "web_models.png"), fullPage: true });
await writeFile(path.join(out, "web_models.json"), JSON.stringify(report, null, 1));
console.log(faults.length ? faults : "PASS");
process.exitCode = faults.length ? 1 : 0;
await browser.close();
