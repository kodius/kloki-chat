/**
 * Guards the one thing `lib/tokens.ts` claims: that every hex in it is the
 * hsl() of the same name in `global.css`.
 *
 * The two files exist because a class name cannot reach an SVG fill or a native
 * shadow, so the palette has to be readable from both CSS and TS. That is a
 * duplication, and the only reason it is a safe one is this check — without it
 * the pair drifts a digit at a time, which is how the app ended up painted in
 * an indigo that was not the logotype's.
 *
 *     node scripts/check-tokens.mjs
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const hslToHex = (h, s, l) => {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const channel = (n) => {
    const k = (n + h / 30) % 12;
    const value = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`.toUpperCase();
};

const css = readFileSync(join(root, "global.css"), "utf8");
const block = (name) => css.split(name, 2)[1].split("\n}", 1)[0];

const declared = (text) => {
  const out = new Map();
  const pattern = /--([a-z0-9-]+):\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%;/g;
  for (const [, name, h, s, l] of text.matchAll(pattern)) {
    out.set(name, hslToHex(Number(h), Number(s), Number(l)));
  }
  return out;
};

const light = declared(block(":root {"));
const dark = new Map([
  ...light,
  ...declared(block("@media (prefers-color-scheme: dark) {")),
]);

// The TS side, read as text rather than imported: this script has to run before
// anything is built, and a scale is a flat `stop: "#HEX"` list either way.
const tokens = readFileSync(join(root, "lib/tokens.ts"), "utf8");
const modes = {
  light: tokens.split("light: {", 2)[1].split("\n  dark: {", 1)[0],
  dark: tokens.split("\n  dark: {", 2)[1].split("\n  },\n} as const;", 1)[0],
};

const problems = [];
for (const [mode, text] of Object.entries(modes)) {
  const source = mode === "light" ? light : dark;
  const scalePattern = /^    ([a-z]+): \{$([\s\S]*?)^    \},$/gm;
  for (const [, scale, body] of text.matchAll(scalePattern)) {
    for (const [, stop, hex] of body.matchAll(
      /^\s*(\d+): "(#[0-9A-F]{6})",$/gm,
    )) {
      const expected = source.get(`${scale}-${stop}`);
      if (!expected) {
        problems.push(
          `${mode}.${scale}[${stop}] has no --${scale}-${stop} in global.css`,
        );
      } else if (expected !== hex) {
        problems.push(
          `${mode}.${scale}[${stop}] is ${hex}, global.css says ${expected}`,
        );
      }
    }
  }
}

if (problems.length > 0) {
  console.error("lib/tokens.ts has drifted from global.css:\n");
  for (const problem of problems) console.error(`  ${problem}`);
  console.error(
    "\nRe-derive the hex from the hsl() rather than editing either by eye.",
  );
  process.exit(1);
}

console.log("lib/tokens.ts matches global.css.");
