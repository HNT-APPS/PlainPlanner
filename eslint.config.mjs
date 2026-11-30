// Same rules as the Obsidian community plugin review bot.
import obsidianmd from 'eslint-plugin-obsidianmd';
import globals from 'globals';

export default [
  { ignores: ['main.js', 'node_modules/**', 'tests/**', '*.mjs', 'TEST*/**', 'REVIEW/**'] },
  ...obsidianmd.configs.recommended,
  {
    files: ['src/**/*.ts'],
    languageOptions: {
      globals: { ...globals.browser },
      parserOptions: { project: './tsconfig.json', tsconfigRootDir: import.meta.dirname },
    },
  },
];
