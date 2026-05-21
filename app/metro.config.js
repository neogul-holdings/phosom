// Register custom asset extensions so require('@/assets/...')
// resolves at bundle time and ships inside the APK as raw assets.
//
// `preset` — .frame.preset archives loaded by bundledPresets.ts
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
for (const ext of ['preset']) {
  if (!config.resolver.assetExts.includes(ext)) {
    config.resolver.assetExts.push(ext);
  }
}

module.exports = config;
