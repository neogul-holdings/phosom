// Register custom asset extensions so require('@/assets/...')
// resolves at bundle time and ships inside the APK as raw assets.
//
// `preset`   — .frame.preset archives loaded by bundledPresets.ts
// `imgbundle` — bundled images that need a real file:// URI in release
//              (e.g. stickers). Standard .png files are packaged as
//              Android drawable resources whose URI is just the
//              resource name, which expo-file-system can't read.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
for (const ext of ['preset', 'imgbundle']) {
  if (!config.resolver.assetExts.includes(ext)) {
    config.resolver.assetExts.push(ext);
  }
}

module.exports = config;
