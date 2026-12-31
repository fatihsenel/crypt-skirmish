// npm run lint: catches undefined names and unused code, the bugs tests and the build miss.
import globals from 'globals';

export default [
  { ignores: ['dist/', 'dist-itch/', 'dist-steam/', 'dist-steam-demo/', 'release/', 'public/', 'node_modules/', 'desktop/node_modules/'] },
  {
    files: ['**/*.js', '**/*.mjs'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: { ...globals.browser } },
    rules: {
      'no-undef': 'error',
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', ignoreRestSiblings: true }],
      'no-unreachable': 'error',
      'no-dupe-keys': 'error',
      'no-dupe-class-members': 'error', // a method named like a getter replaces it
      'no-self-assign': 'error',
    },
  },
  { files: ['scripts/**', 'tests/**', 'desktop/**', '*.config.js'], languageOptions: { globals: { ...globals.node } } },
];
