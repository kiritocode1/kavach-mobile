module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      ['babel-preset-expo', { jsxImportSource: 'nativewind' }],
    ],
    plugins: [
      'react-native-worklets/plugin', // Reanimated 4 uses worklets plugin, not reanimated/plugin
    ],
  };
};