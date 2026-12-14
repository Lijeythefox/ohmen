import { existsSync } from "node:fs";
import puppeteer from "puppeteer-core";

const PLACES = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
];
export const chromePath = PLACES.find((place) => place && existsSync(place));
export const flags = ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--hide-scrollbars"];
export const BASE = (process.env.SITE ?? "http://localhost:4330").replace(/\/+$/, "");
export const root = new URL(BASE).pathname.replace(/\/+$/, "");
export const plain = (address) => (address?.startsWith(root) ? address.slice(root.length) : address);

export async function open() {
  if (!chromePath) throw new Error("Chrome or Edge wasn't found. Set CHROME_PATH to the full path of the program.");
  return puppeteer.launch({ executablePath: chromePath, headless: true, args: flags, protocolTimeout: 60000 });
}

export async function visit(browser, address, { width = 1440, height = 900, scale = 1, phone = false, calm = true, before } = {}) {
  const page = await browser.newPage();
  const problems = [];
  const guess = (url) => url === new URL("/favicon.ico", BASE).href;
  page.on("pageerror", (fault) => problems.push(`${address}: ${fault.message}`));
  page.on("console", (line) => ["error", "warn"].includes(line.type()) && !guess(line.location().url) && problems.push(`${address}: ${line.type()}: ${line.text()}`));
  page.on("requestfailed", (request) => problems.push(`${address}: could not load ${request.url()}`));
  page.on("response", (answer) => answer.status() >= 400 && !guess(answer.url()) && problems.push(`${address}: ${answer.status()} ${answer.url()}`));
  await page.setViewport({ width, height, deviceScaleFactor: scale, isMobile: phone, hasTouch: phone });
  if (calm) await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  if (before) await page.evaluateOnNewDocument(before);
  await page.goto(BASE + address, { waitUntil: "load", timeout: 90000 });
  await page.waitForFunction(() => document.body && !document.querySelector('meta[http-equiv="refresh"]'));
  return { page, problems };
}

export async function settle(page, selector = ".view", limit = 60000) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += innerHeight * 0.7) {
      scrollTo(0, y);
      await new Promise((done) => setTimeout(done, 250));
    }
    scrollTo(0, 0);
  });
  await page.waitForFunction((s) => [...document.querySelectorAll(s)].every((v) => v.dataset.ready || v.dataset.still || v.dataset.failed), { timeout: limit }, selector);
  await new Promise((done) => setTimeout(done, 900));
}
