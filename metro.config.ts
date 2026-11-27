const { getDefaultConfig } = require("expo/metro-config");
const { withNativewind } = require("nativewind/metro");

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Variable inlining bakes a token declared once (every `--color-*` in `@theme`)
// into a fixed colour at build time, light value included, so dark mode never
// reaches a class like `bg-background`. Keep them as live variables.
module.exports = withNativewind(config, { inlineVariables: false });
