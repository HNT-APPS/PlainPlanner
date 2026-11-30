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
  // TEMPORARY while the code is being typed (TypeScript move, stages 0-3):
  // untyped code is all `any`. Removed in stage 4, back to errors.
  {
    files: ['src/**/*.ts'],
    rules: {
      '@typescript-eslint/no-unsafe-assignment': 'warn',
      '@typescript-eslint/no-unsafe-member-access': 'warn',
      '@typescript-eslint/no-unsafe-call': 'warn',
      '@typescript-eslint/no-unsafe-return': 'warn',
      '@typescript-eslint/no-unsafe-argument': 'warn',
    },
  },
];
