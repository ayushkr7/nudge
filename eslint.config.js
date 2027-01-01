// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/*'] },
  {
    // TypeScript checks these, and this rule misreads how expo-notifications exports its enums.
    rules: { 'import/namespace': 'off' },
  },
]);
