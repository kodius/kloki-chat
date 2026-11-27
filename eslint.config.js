// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");
const prettierConfig = require("eslint-config-prettier");
const globals = require("globals");

module.exports = defineConfig([
  expoConfig,
  // Formatting belongs to Prettier; this turns off every rule that would argue
  // with it.
  prettierConfig,
  {
    ignores: [
      ".expo/*",
      "android/*",
      "ios/*",
      "dist/*",
      "modules/*/android/*",
      "modules/*/ios/*",
      "schema.d.ts",
      "zulip-schema.d.ts",
    ],
  },
  {
    rules: {
      // The React Compiler's rules. The app does not run the compiler, and
      // these flag patterns it uses on purpose: the latest-callback ref
      // (`ref.current = props.onX` during render), Reanimated's `.value`
      // writes, and `new Date()` for "now" while rendering.
      "react-hooks/refs": "off",
      "react-hooks/immutability": "off",
      "react-hooks/purity": "off",
      "react-hooks/incompatible-library": "off",
      // Kept, as a nudge: state that follows from props is computed or set
      // during render, not one effect later.
      "react-hooks/set-state-in-effect": "warn",
      // Native modules are `require`d lazily on purpose: a static import throws
      // on any binary built before the module was linked (see CLAUDE.md,
      // Google Sign-In).
      "@typescript-eslint/no-require-imports": "off",
    },
  },
  {
    // The `_Button` naming of the shared UI kit hides these components from
    // rules-of-hooks, which only recognises names starting with a capital.
    files: ["components/ui/**/*.tsx"],
    rules: { "react-hooks/rules-of-hooks": "off" },
  },
  {
    files: ["plugins/**/*.js", "scripts/**/*.mjs", "*.config.{js,ts}"],
    languageOptions: { globals: globals.node },
  },
]);
