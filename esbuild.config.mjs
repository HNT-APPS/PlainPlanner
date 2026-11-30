// Builds src/main.ts into main.js, the file Obsidian loads.
// node esbuild.config.mjs          one build
// node esbuild.config.mjs --watch  rebuild on every change
import esbuild from 'esbuild';
import { builtinModules } from 'node:module';

const watch = process.argv.includes('--watch');

const ctx = await esbuild.context({
  entryPoints: ['src/main.ts'],
  outfile: 'main.js',
  bundle: true,
  format: 'cjs',
  platform: 'browser',
  target: 'es2020',
  external: ['obsidian', 'electron', '@codemirror/*', '@lezer/*', ...builtinModules],
  sourcemap: watch ? 'inline' : false,
  minify: false,
  legalComments: 'inline',
  logLevel: 'info',
  banner: {
    js: '/*\n * Plain Planner - built from the TypeScript sources in src/ (https://github.com/HNT-APPS/PlainPlanner).\n * Copyright (C) 2026 HNT Apps\n * SPDX-License-Identifier: GPL-3.0-or-later\n */',
  },
});

if (watch) {
  await ctx.watch();
} else {
  await ctx.rebuild();
  await ctx.dispose();
}
