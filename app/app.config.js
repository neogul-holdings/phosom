// Expo dynamic config. The static base lives in `app.json`; this file
// extends it with values that need to be read from the environment at
// build time — currently the Kakao native app key, which the
// `@react-native-seoul/kakao-login` config plugin uses to inject the
// OAuth redirect scheme into AndroidManifest and the kakao_app_key
// string resource.
//
// Why a JS config? `app.json` doesn't support `${ENV_VAR}` interpolation,
// and we don't want to commit the native app key to the repo. Each
// environment (dev/prod) supplies its own key via `.env` (loaded by
// Expo CLI) or CI variables.

const baseConfig = require('./app.json').expo;

module.exports = ({ config: _expoConfig }) => {
  const kakaoAppKey = process.env.EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY ?? '';

  // Skip the plugin if the key is missing. Without it, the plugin would
  // emit a non-functional redirect scheme (`kakao` with empty suffix)
  // which silently breaks login. Better to fail loudly at sign-in time
  // than to ship a busted manifest.
  //
  // kotlinVersion: the plugin defaults to '1.5.10' which is so old that
  // KSP refuses it on modern AGP. Pin to a version that's in KSP's
  // supported set (and compatible with Expo SDK 55 / RN 0.83).
  const kakaoPlugin = kakaoAppKey
    ? [
        [
          '@react-native-seoul/kakao-login',
          { kakaoAppKey, kotlinVersion: '2.1.20' },
        ],
      ]
    : [];

  if (!kakaoAppKey) {
    // eslint-disable-next-line no-console
    console.warn(
      '[phosom:config] EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY is not set; ' +
        'Kakao login will not work in this build. Copy .env.example to .env and fill it in.',
    );
  }

  return {
    ...baseConfig,
    plugins: [
      ...(baseConfig.plugins ?? []),
      ...kakaoPlugin,
      "@react-native-firebase/app",
      "@react-native-firebase/analytics",
    ],
  };
};
