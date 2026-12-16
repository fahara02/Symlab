/**
 * Assembles the Relay Zero site (Night Watch) into _site/ for GitHub Pages.
 *
 *   node game/build.mjs
 *
 * Build each Symlab library first (npm run build in its submodule). This copies the game and the built dist/ folders
 * into _site/. The page uses plain browser modules, so there is no bundler step.
 */
import { copyFile, cp, mkdir, rm, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const site = join(root, "_site");

await rm(site, { recursive: true, force: true });
await mkdir(join(site, "assets"), { recursive: true });
await cp(join(root, "game"), site, { recursive: true, filter: (path) => basename(path) !== "build.mjs" });
for (const name of ["fsm", "kalam", "ison"]) {
  await cp(join(root, `symlab-${name}`, "dist"), join(site, "vendor", name), { recursive: true });
}
await copyFile(join(root, "assets", "symlab-logo.jpeg"), join(site, "assets", "symlab-logo.jpeg"));
await writeFile(join(site, ".nojekyll"), "");

console.log(`Relay Zero site built at ${site}`);
