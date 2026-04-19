// Register custom asset extensions so require('@/assets/presets/*.frame.preset')
// resolves at bundle time and ships inside the APK.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
if (!config.resolver.assetExts.includes('preset')) {
  config.resolver.assetExts.push('preset');
}

module.exports = config;
