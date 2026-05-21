// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require("eslint-config-expo/flat");

// Guardrail: the offline core (editor, camera, lib/*) must never reach
// into @/online. The dependency direction is online → offline only, so
// the editor stays buildable and runnable without any networked code.
// One exception: src/lib/bookmarkedFrames.ts is intentionally a bridge
// — bookmarks point at both bundled presets and server frames, so it
// has to know about both worlds.
const noOnlineImports = {
  files: [
    "src/lib/**/*.ts",
    "src/lib/**/*.tsx",
    "src/components/editor/**/*.ts",
    "src/components/editor/**/*.tsx",
    "src/components/camera/**/*.ts",
    "src/components/camera/**/*.tsx",
    "src/constants/**/*.ts",
    "src/hooks/useCameraShutter.ts",
  ],
  ignores: [
    "src/lib/bookmarkedFrames.ts",
  ],
  rules: {
    "no-restricted-imports": ["error", {
      patterns: [{
        group: ["@/online", "@/online/*"],
        message:
          "Offline-side modules must not import from @/online. The dependency direction is online → offline only.",
      }],
    }],
  },
};

module.exports = defineConfig([
  expoConfig,
  noOnlineImports,
  {
    ignores: ["dist/*"],
  }
]);
