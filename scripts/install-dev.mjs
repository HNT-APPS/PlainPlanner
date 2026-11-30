// Copies the built plugin into a vault for testing:
//   npm run install-dev -- "<path to vault>"
import fs from 'node:fs';
import path from 'node:path';

const vault = process.argv[2];
if (!vault || !fs.existsSync(path.join(vault, '.obsidian'))) {
  console.error('Usage: npm run install-dev -- "<path to a vault (folder with .obsidian)>"');
  process.exit(1);
}
const dir = path.join(vault, '.obsidian', 'plugins', 'plain-planner');
fs.mkdirSync(dir, { recursive: true });
for (const f of ['main.js', 'manifest.json', 'styles.css']) fs.copyFileSync(f, path.join(dir, f));
console.log(`Copied main.js, manifest.json and styles.css to ${dir}. Reload the plugin in Obsidian.`);
