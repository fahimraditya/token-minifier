import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const outDir = path.join(root, "dist-extension");
const manifestPath = path.join(outDir, "manifest.json");

if (!fs.existsSync(manifestPath)) {
  throw new Error("dist-extension/manifest.json missing — run the extension build first.");
}
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
if (manifest.manifest_version !== 3) {
  throw new Error(`Expected manifest_version 3, got ${manifest.manifest_version}`);
}
for (const required of [
  "index.html",
  "manifest.json",
  "icons/icon16.png",
  "icons/icon32.png",
  "icons/icon48.png",
  "icons/icon128.png",
]) {
  if (!fs.existsSync(path.join(outDir, required))) {
    throw new Error(`dist-extension/${required} is missing`);
  }
}

const releaseDir = path.join(root, "release");
fs.mkdirSync(releaseDir, { recursive: true });
const zipName = `token-minifier-extension-v${manifest.version}.zip`;
const zipPath = path.join(releaseDir, zipName);
fs.rmSync(zipPath, { force: true });
execFileSync("zip", ["-r", "-q", zipPath, ".", "-x", "*.DS_Store"], { cwd: outDir });

const listing = execFileSync("unzip", ["-Z1", zipPath], { encoding: "utf8" });
if (!listing.split("\n").includes("manifest.json")) {
  throw new Error("Packaged zip does not contain manifest.json at its root");
}
const sizeKb = Math.round(fs.statSync(zipPath).size / 1024);
console.log(`Packaged ${path.relative(root, zipPath)} (${sizeKb} KB, v${manifest.version})`);
