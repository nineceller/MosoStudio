import js from '@eslint/js';
import ts from 'typescript-eslint';
import globals from 'globals';

export default [
  { ignores: ['index.html', 'dist/**', 'examples/**', '.workbuddy/**', 'node_modules/**'] },
  js.configs.recommended,
  ...ts.configs.recommended.map((config) => ({ ...config, files: ['**/*.ts'] })),
  {
    files: ['build.js', 'test.js', 'tests/**', 'eslint.config.js'],
    languageOptions: { globals: globals.node },
  },
  { files: ['studio/**'], languageOptions: { globals: globals.browser } },
  {
    files: ['src/**'],
    languageOptions: { globals: { console: 'readonly' } },
    rules: {
      'no-restricted-imports': ['error', { patterns: ['**/studio/**'] }],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Use the seeded RNG.' },
      ],
    },
  },
  { files: ['**/*.ts'], rules: { '@typescript-eslint/consistent-type-imports': 'error' } },
];
