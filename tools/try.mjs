import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { open, plain, root, settle, visit } from "./browser.mjs";

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.resolve(web, "../docs/screenshots/in_use");
await mkdir(out, { recursive: true });
const { products } = await import("../src/data/products.js");
const results = [];
const check = (name, good, detail = "") => results.push({ check: name, result: good ? "pass" : "FAIL", detail: String(detail) });
const pause = (time) => new Promise((done) => setTimeout(done, time));
const sizes = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844, scale: 2, phone: true } };

async function session(address, view, work, go = 1) {
  const before = results.length;
  try {
    await attempt(address, view, work);
  } catch (fault) {
    if (go === 3) throw fault;
    console.log(`${address} ${view}: trying again, ${fault.message}`);
    results.length = before;
    await session(address, view, work, go + 1);
  }
}

async function attempt(address, view, work) {
  const browser = await open();
  try {
    const { page, problems } = await visit(browser, address, sizes[view]);
    await settle(page);
    await work(page, (name) => page.screenshot({ path: path.join(out, `${name}_${view}.png`) }));
    check(`${address} ${view}: no errors`, !problems.length, problems.join(" "));
    console.log(`${address} ${view}: finished`);
  } finally {
    await browser.close().catch(() => {});
  }
}

const readout = (page) => page.$eval("[data-readout]", (item) => item.textContent);
const tabTo = async (page, test, limit = 60) => {
  for (let i = 0; i < limit; i++) {
    await page.keyboard.press("Tab");
    if (await page.evaluate(test)) return i + 1;
  }
  return 0;
};

for (const view of ["desktop", "mobile"]) {
  await session("/k6-pocket-c3/", view, async (page, shoot) => {
    const spot = await page.evaluate(() => {
      const { viewer } = document.querySelector("[data-explorer]");
      viewer.board.object.updateMatrixWorld();
      const at = viewer.board.spotOf("U1").project(viewer.stage.camera), area = viewer.stage.canvas.getBoundingClientRect();
      return { x: area.left + ((at.x + 1) / 2) * area.width, y: area.top + ((1 - at.y) / 2) * area.height };
    });
    if (view === "mobile") await page.touchscreen.tap(spot.x, spot.y);
    else await page.mouse.click(spot.x, spot.y);
    await pause(900);
    const text = await readout(page);
    check(`${view}: picking the module on the board names it`, text.startsWith("U1"), text);
    await shoot("k6_part");
    await page.keyboard.press("Escape");
    await page.evaluate(() => document.querySelector('[data-net="IO8"]').click());
    await pause(1200);
    check(`${view}: picking a connection explains it`, (await readout(page)).startsWith("IO8"), await readout(page));
    await page.evaluate(() => scrollTo(0, document.querySelector(".stick").offsetTop));
    await pause(500);
    await shoot("k6_connection");
    await page.evaluate(() => document.querySelector("[data-clear]").click());
    await page.evaluate(() => document.querySelector("[data-lift]").click());
    await pause(900);
    const gap = await page.evaluate(() => {
      const { viewer } = document.querySelector("[data-explorer]");
      const { item, home } = viewer.board.parts.get("U1");
      return item.position.y - home.y;
    });
    check(`${view}: the parts lift 11 mm`, Math.abs(gap - 11) < 0.1, `${gap} mm`);
    await shoot("k6_lifted");
    await page.evaluate(() => {
      document.querySelector("[data-lift]").click();
      document.querySelector("[data-flip]").click();
    });
    await pause(900);
    check(`${view}: the board turns over`, await page.evaluate(() => document.querySelector("[data-explorer]").viewer.turn.facingBack()));
    await shoot("k6_back");
  });
}

await session("/", "desktop", async (page, shoot) => {
  await page.keyboard.press("Tab");
  check("keyboard: the first stop is the skip link", await page.evaluate(() => document.activeElement.classList.contains("skip")));
  await shoot("home_skip_link");
});

const state = async (page) => {
  const found = await look(page);
  return { ...found, links: found.links.map(plain), here: found.here.map(plain) };
};
const look = (page) => page.evaluate(() => {
  const menu = document.querySelector("[data-menu]"), opener = document.querySelector("[data-menu-open]"), boards = menu.querySelector("[data-menu-boards]");
  return {
    open: menu.open, says: opener.getAttribute("aria-expanded"), name: opener.getAttribute("aria-label"), inside: menu.contains(document.activeElement),
    back: document.activeElement === opener, list: boards.getAttribute("aria-expanded"),
    links: [...menu.querySelectorAll("a")].filter((a) => a.checkVisibility()).map((a) => a.getAttribute("href")),
    here: [...menu.querySelectorAll("[aria-current]")].filter((a) => a.checkVisibility()).map((a) => a.getAttribute("href")),
  };
});

for (const view of ["desktop", "mobile"]) {
  await session("/", view, async (page, shoot) => {
    const start = await state(page);
    check(`menu ${view}: the button is called Menu and says closed`, start.name === "Menu" && start.says === "false" && !start.open);
    await page.click("[data-menu-open]");
    await pause(400);
    const opened = await state(page);
    check(`menu ${view}: it opens, says so and takes the focus`, opened.open && opened.says === "true" && opened.inside);
    check(`menu ${view}: The seven starts folded away`, opened.list === "false" && opened.links.join() === "/,/checked/", opened.links.join(" "));
    check(`menu ${view}: it shows the current page`, opened.here.join() === "/", opened.here.join(" "));
    await shoot("menu_folded");
    await page.click("[data-menu-boards]");
    await pause(400);
    const spread = await state(page);
    const wanted = ["/", "/seven/", ...products.map((p) => `/${p.slug}/`), "/checked/"];
    check(`menu ${view}: The seven opens into every board`, spread.list === "true" && spread.links.join() === wanted.join(), spread.links.join(" "));
    await shoot("menu_open");
    await page.click("[data-menu-boards]");
    check(`menu ${view}: The seven folds away again`, (await state(page)).links.length === 2);
    await page.click("[data-menu-close]");
    await pause(100);
    const closed = await state(page);
    check(`menu ${view}: the close button shuts it and gives the focus back`, !closed.open && closed.says === "false" && closed.back);
    await page.click("[data-menu-open]");
    await page.keyboard.press("Escape");
    await pause(100);
    const escaped = await state(page);
    check(`menu ${view}: Escape shuts it and gives the focus back`, !escaped.open && escaped.says === "false" && escaped.back);
    await page.click("[data-menu-open]");
    await pause(400);
    await page.mouse.click(20, 500);
    check(`menu ${view}: clicking outside shuts it`, !(await state(page)).open);
  });
}

await session("/k4-volt/", "desktop", async (page) => {
  await page.click("[data-menu-open]");
  const found = await state(page);
  check("menu: on a board page the list starts open on that board", found.list === "true" && found.here.join() === "/k4-volt/", found.here.join(" "));
});

await session("/", "desktop", async (page) => {
  const opener = await tabTo(page, () => document.activeElement.matches("[data-menu-open]"));
  await page.keyboard.press("Enter");
  const toggle = await tabTo(page, () => document.activeElement.matches("[data-menu-boards]"));
  await page.keyboard.press("Enter");
  const reached = new Set();
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press("Tab");
    reached.add(plain(await page.evaluate(() => document.activeElement.getAttribute("href"))));
  }
  check("keyboard: every board can be reached through the menu", opener && toggle && products.every((p) => reached.has(`/${p.slug}/`)), [...reached].join(" "));
});

const { moved } = await import("../src/data/moved.js");
for (const [from, to] of Object.entries(moved)) {
  await session(`${from}/`, "desktop", async (page) => {
    await page.waitForFunction((path) => location.pathname === path, { timeout: 8000 }, root + to).catch(() => {});
    const landed = plain(await page.evaluate(() => location.pathname));
    check(`old link ${from}/ goes to the right board`, landed === to, landed);
  });
}

const holdTimers = () => {
  const real = window.setTimeout;
  window.held = [];
  window.setTimeout = (run, time, ...rest) => (time >= 10000 ? held.push({ run, time }) : real(run, time, ...rest));
};
for (const calm of [false, true]) {
  const browser = await open();
  const { page } = await visit(browser, "/", { ...sizes.desktop, calm, before: holdTimers });
  await page.waitForFunction(() => held.length);
  const seen = await page.evaluate(async () => {
    const wait = (time) => new Promise((done) => setTimeout(done, time));
    const moving = () => document.getAnimations().map((a) => [a.effect.target.closest(".bar") && a.effect.target.matches(".pupil"), a.effect.getTiming().duration]);
    held.at(-1).run();
    const first = moving();
    await wait(600);
    const after = moving().length;
    for (let i = 0; i < 60; i++) held.at(-1).run();
    const times = held.map((item) => item.time);
    document.getAnimations().forEach((a) => a.cancel());
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    held.at(-1).run();
    return { first, after, hidden: moving().length, shortest: Math.min(...times), longest: Math.max(...times) };
  });
  if (calm) check("blink: none when animations are turned off", !seen.first.length, JSON.stringify(seen));
  else {
    check("blink: only the pupil in the bar moves, for 0.38 s", JSON.stringify(seen.first) === "[[true,380]]", JSON.stringify(seen.first));
    check("blink: it's over within a second", seen.after === 0);
    check("blink: it waits 20 to 45 seconds", seen.shortest >= 20000 && seen.longest <= 45000, `${Math.round(seen.shortest)} to ${Math.round(seen.longest)} ms`);
    check("blink: none when the tab is hidden", seen.hidden === 0);
  }
  await browser.close().catch(() => {});
}

await session("/k3-logic-probe/", "desktop", async (page) => {
  check("keyboard: the 3D board can be reached", await tabTo(page, () => document.activeElement.tagName === "CANVAS"));
  const before = await page.evaluate(() => document.querySelector("[data-explorer]").viewer.turn.goal.yaw);
  await page.keyboard.press("ArrowRight");
  await pause(300);
  const after = await page.evaluate(() => document.querySelector("[data-explorer]").viewer.turn.goal.yaw);
  check("keyboard: arrow keys turn it", before !== after, `${before} to ${after}`);
  check("keyboard: a part in the list can be reached", await tabTo(page, () => document.activeElement.dataset.ref === "BZ1"));
  await page.keyboard.press("Enter");
  await pause(500);
  check("keyboard: Enter picks it", (await readout(page)).startsWith("BZ1"), await readout(page));
  await page.keyboard.press("Escape");
  check("keyboard: Escape lets go", (await readout(page)).startsWith("Pick any part"));
});

const browser = await open();
const { page } = await visit(browser, "/", { ...sizes.desktop, calm: false });
await settle(page);
await pause(5000);
const still = await page.evaluate(async () => {
  let frames = 0;
  const real = window.requestAnimationFrame;
  window.requestAnimationFrame = (work) => {
    frames++;
    return real(work);
  };
  await new Promise((done) => setTimeout(done, 1500));
  return frames;
});
const front = await open();
const { page: home } = await visit(front, "/", { ...sizes.desktop, calm: false });
await pause(500);
const eye = async () => (await (await home.$(".watcher img")).screenshot()).toString("base64");
const place = () => home.$eval(".watcher img", (item) => Math.round(item.getBoundingClientRect().top));
const [seen, spot] = [await eye(), await place()];
await home.mouse.move(1300, 150);
await pause(700);
const pointed = await eye();
await home.evaluate(() => scrollTo({ top: 900, behavior: "instant" }));
await pause(700);
check("front page: the eye ignores the pointer", seen === pointed);
check("front page: the eye stays put while you scroll", (await place()) === spot, `${spot} then ${await place()}`);
await front.close().catch(() => {});

check("motion: nothing keeps moving once it has settled", still < 3, `${still} frames in 1.5 s`);
await browser.close().catch(() => {});

console.table(results);
for (const { check: name, detail } of results.filter((r) => r.result === "FAIL")) console.log(`FAIL: ${name}: ${detail}`);
process.exitCode = results.some((r) => r.result === "FAIL") ? 1 : 0;
