/**
 * Assembles the Relay Zero game site into _site/ for GitHub Pages.
 *
 *   node game/build.mjs
 *
 * Each Symlab library is built first (npm run build in its submodule); this script
 * copies the game shell and the built dist/ folders into _site/, plus brand logos.
 * The page uses plain browser ESM imports, so no bundler step is needed here.
 */
import { cp, copyFile, mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const game = join(root, "game");
const site = join(root, "_site");

const libraries = [
  { name: "fsm", dir: "symlab-fsm", logo: "logo.png" },
  { name: "kalam", dir: "symlab-kalam", logo: "logo.png" },
  { name: "ison", dir: "symlab-ison", logo: "logo.png" },
];

await rm(site, { recursive: true, force: true });
await mkdir(site, { recursive: true });
await mkdir(join(site, "assets"), { recursive: true });

for (const file of ["index.html", "styles.css", "main.js"]) {
  await copyFile(join(game, file), join(site, file));
}

for (const lib of libraries) {
  const dist = join(root, lib.dir, "dist");
  await cp(dist, join(site, "vendor", lib.name), { recursive: true });
  await copyFile(join(root, lib.dir, "assets", lib.logo), join(site, "assets", `${lib.name}-logo.png`));
}

await copyFile(join(root, "assets", "symlab-logo.jpeg"), join(site, "assets", "symlab-logo.jpeg"));
await writeFile(join(site, ".nojekyll"), "");

console.log(`Relay Zero site built at ${site}`);
