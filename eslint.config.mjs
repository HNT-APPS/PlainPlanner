// Same rules as the Obsidian community plugin review bot.
import obsidianmd from 'eslint-plugin-obsidianmd';
import globals from 'globals';

export default [
  ...obsidianmd.configs.recommended,
  {
    files: ['main.js'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: { ...globals.browser, require: 'readonly', module: 'writable' },
      parserOptions: { project: './tsconfig.json', tsconfigRootDir: import.meta.dirname },
    },
  },
];
