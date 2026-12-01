/**
 * Writes `assets/licenses.json`: the packages the app is built from (the
 * direct dependencies in `package.json`) with the license each declares,
 * for the screen that lists them.
 *
 *     node scripts/generate-licenses.mjs
 *
 * Run after adding or removing a dependency; `pnpm check:licenses` fails
 * when the file is out of date.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));

const licenseOf = (manifest) =>
  typeof manifest.license === "string"
    ? manifest.license
    : (manifest.license?.type ?? "see package");

const packages = Object.keys(read("package.json").dependencies)
  .sort((a, b) => a.localeCompare(b))
  .map((name) => {
    const manifest = read(`node_modules/${name}/package.json`);
    return { name, version: manifest.version, license: licenseOf(manifest) };
  });

/** What ships in the app that isn't an npm package. */
const assets = [
  { name: "Raleway (typeface)", version: "", license: "OFL-1.1" },
  { name: "KaTeX fonts", version: "", license: "MIT" },
  { name: "Lucide (icon font)", version: "", license: "ISC" },
];

const output = `${JSON.stringify([...packages, ...assets], null, 2)}\n`;
const target = join(root, "assets/licenses.json");

if (process.argv.includes("--check")) {
  let current = "";
  try {
    current = readFileSync(target, "utf8");
  } catch {
    // Missing counts as out of date.
  }
  if (current !== output) {
    console.error(
      "assets/licenses.json is out of date: run `pnpm generate:licenses`.",
    );
    process.exit(1);
  }
  console.log("assets/licenses.json is up to date.");
} else {
  writeFileSync(target, output);
  console.log(`${packages.length + assets.length} entries written.`);
}
