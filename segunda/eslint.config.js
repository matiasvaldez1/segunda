const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  { ignores: ['public/mapa/*', 'dist/*', 'dist-*/*', '.expo/*', 'expo-env.d.ts'] },
  { files: ['jest.setup.js'], languageOptions: { globals: { jest: 'readonly' } } },
  { rules: { 'no-console': 'error' } },
]);
