import { existsSync } from "node:fs";
import { defineConfig } from "astro/config";
import { SITE_URL } from "./src/config.js";
import { moved } from "./src/data/moved.js";

const labPages = ["index", "purpose", "direction", "shade", "font", "accent", "structure", "hero", "type", "colour", "product", "voice", "motion", "footer", "models"];

const base = process.env.SITE_BASE || "/";
const redirects = Object.fromEntries(Object.entries(moved).map(([from, to]) => [from, base.replace(/\/+$/, "") + to]));

const lab = {
  name: "lab",
  hooks: {
    "astro:config:setup": ({ command, injectRoute }) => {
      const wanted = command === "dev" || process.argv.join(" ").includes("--mode lab");
      if (!wanted) return;
      for (const page of labPages.filter((name) => existsSync(`src/lab/${name}.astro`))) {
        const alone = page === "index" || page === "models";
        injectRoute({ pattern: page === "index" ? "/lab" : alone ? `/lab/${page}` : `/lab/${page}/[v]`, entrypoint: `./src/lab/${page}.astro` });
      }
    },
  },
};

export default defineConfig({
  site: process.env.SITE_ORIGIN || SITE_URL,
  base,
  integrations: [lab],
  redirects,
  devToolbar: { enabled: false },
  build: { inlineStylesheets: "always" },
  vite: { build: { chunkSizeWarningLimit: 900 } },
});
