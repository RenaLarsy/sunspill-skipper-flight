// main.ts — hand Sunspill Skipper to make.fun.
// Copies game/ and screenshots/ into the output directory and writes the
// dossier the judge reads, using the kit's own buildDossier unchanged.
// Runs on Node 22, standard library only, same bytes on every run.

import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

// The bounty's caps: 160 KiB of source text in the dossier, and
// screenshots of at most 4 images of at most 256 KiB each.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
};

function freshCopy(from: string, to: string): void {
  rmSync(to, { recursive: true, force: true });
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

function main(): void {
  mkdirSync(outputDir, { recursive: true });
  freshCopy(join(repoRoot, "game"), join(outputDir, "game"));
  freshCopy(join(repoRoot, "screenshots"), join(outputDir, "screenshots"));
  const dossier = buildDossier(outputDir, DOSSIER_CAPS);
  writeFileSync(join(outputDir, "dossier.json"), dossier);
  console.log("Sunspill Skipper handed in: game/, screenshots/, dossier.json (" + dossier.length + " bytes)");
}

main();
