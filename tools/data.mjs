import { mkdir, readFile, readdir, writeFile, copyFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const design = path.resolve(web, "..", "Keychain PCBs rev0.3");
const roles = JSON.parse(await readFile(path.join(web, "src/data/roles.json"), "utf8"));
const round = (value) => Math.round(value * 1000) / 1000;
const natural = (a, b) => a.localeCompare(b, "en", { numeric: true });
const tracksPerSide = { "F.Cu": 0, "B.Cu": 1 };

function cleanNet(net) {
  return net.startsWith("unconnected-") ? "" : net.replace(/^\//, "");
}

function tidy(ref, value) {
  if (/^R\d/.test(ref) && /^[\d.]+[kM]?$/.test(value)) return value.replace(/^([\d.]+)([kM]?)$/, "$1 $2Ω");
  return value.replace(/(?<![A-Za-z\d.])([\d.]+)([uµnp]F|mA|MHz|nm|A|V)\b/g, "$1 $2").replace("uF", "µF").replace(/F (\d+ V)/, "F, $1").replace(/A (\d+ V)/, "A, $1").replace("PTC ", "Fuse, ").replace("USB-C", "USB-C socket").replace(/^OLED 0.91in$/, "OLED 0.91 inch");
}

function readPart(part, notes) {
  const role = notes[part.ref];
  if (!role) throw new Error(`No description for ${part.ref}. Add it to src/data/roles.json`);
  const seen = new Set();
  const pads = part.pads
    .map((pad) => ({ net: cleanNet(pad.net), x: round(pad.x), y: round(pad.y), w: pad.w, h: pad.h, turn: pad.rot % 180, round: pad.shape === "circle" || pad.shape === "oval", through: pad.drill > 0 }))
    .filter((pad) => {
      const key = `${pad.x},${pad.y},${pad.w},${pad.h}`;
      return !seen.has(key) && seen.add(key);
    });
  const value = part.value === "REF ONLY" ? role.match(/\b(\d{4}|SOT-23)\b/)[0] : tidy(part.ref, part.value);
  return { ref: part.ref, value, role, side: part.side, fitted: part.fitted, box: part.courtyard_mm.map(round), pads };
}

const boards = {};
await mkdir(path.join(web, "public/data"), { recursive: true });
for (const folder of (await readdir(design, { withFileTypes: true })).filter((f) => f.isDirectory())) {
  const code = folder.name.split(" ")[0];
  const layout = JSON.parse(await readFile(path.join(design, folder.name, "3d", `${code}_layout.json`), "utf8"));
  const parts = layout.parts.map((part) => readPart(part, roles[code])).sort((a, b) => natural(a.ref, b.ref));
  const extra = Object.keys(roles[code]).filter((ref) => !parts.some((part) => part.ref === ref));
  if (extra.length) throw new Error(`${code}: roles.json describes parts that aren't on the board: ${extra}`);
  const nets = [...new Set(parts.flatMap((part) => part.pads.map((pad) => pad.net)).filter(Boolean))].sort(natural);
  const copper = {
    code,
    parts,
    nets,
    tracks: layout.tracks.map((t) => [round(t.x1), round(t.y1), round(t.x2), round(t.y2), t.w, tracksPerSide[t.layer], nets.indexOf(cleanNet(t.net))]),
    vias: layout.vias.map((v) => [round(v.x), round(v.y), v.d, nets.indexOf(cleanNet(v.net ?? ""))]),
  };
  await writeFile(path.join(web, "public/data", `${code}.json`), JSON.stringify(copper));
  const connections = Object.fromEntries(nets.map((net) => [net, parts.filter((p) => p.pads.some((pad) => pad.net === net)).map((p) => p.ref)]));
  boards[code] = {
    size: [layout.board.w, layout.board.h, layout.board.thickness],
    parts: parts.map(({ ref, value, role, side, fitted }) => ({ ref, value, role, side, fitted })),
    connections,
    counts: { fitted: parts.filter((p) => p.fitted).length, tracks: layout.tracks.length, vias: layout.vias.length, nets: nets.length },
  };
}
await writeFile(path.join(web, "src/data/boards.json"), JSON.stringify(boards));
await mkdir(path.join(web, "src/brand"), { recursive: true });
await copyFile(path.resolve(web, "../brand/ohmen-wordmark/barlow-sigma-white.svg"), path.join(web, "src/brand/wordmark.svg"));
const decoder = path.join(web, "node_modules/three/examples/jsm/libs/draco/gltf");
await mkdir(path.join(web, "public/draco"), { recursive: true });
for (const file of ["draco_decoder.wasm", "draco_wasm_wrapper.js"]) await copyFile(path.join(decoder, file), path.join(web, "public/draco", file));
console.log(Object.entries(boards).map(([code, b]) => `${code}: ${b.counts.fitted} fitted parts, ${b.counts.nets} nets, ${b.counts.tracks} tracks, ${b.counts.vias} vias`).join("\n"));
