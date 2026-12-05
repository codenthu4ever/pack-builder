// Run after `vite build`: fails the build if dist/pack-builder.html is
// missing or would load anything from the network.
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { findExternalResources } from './offline-check.mjs';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const file = dist + 'pack-builder.html';

if (!existsSync(file)) {
  console.error('check-offline: dist/pack-builder.html was not created.');
  process.exit(1);
}
const extra = readdirSync(dist).filter((f) => f !== 'pack-builder.html');
if (extra.length) {
  console.error(`check-offline: dist/ should hold only pack-builder.html, found also: ${extra.join(', ')}`);
  process.exit(1);
}
const problems = findExternalResources(readFileSync(file, 'utf8'));
if (problems.length) {
  console.error('check-offline: the built file is not self-contained:');
  for (const p of problems) console.error('  - ' + p);
  process.exit(1);
}
const kb = (statSync(file).size / 1024).toFixed(1);
console.log(`check-offline: OK, dist/pack-builder.html is self-contained (${kb} KB).`);

// The committed copy for direct download, if there is one.
const committed = fileURLToPath(new URL('../download/pack-builder.html', import.meta.url));
if (existsSync(committed)) {
  const p2 = findExternalResources(readFileSync(committed, 'utf8'));
  if (p2.length) {
    console.error('check-offline: download/pack-builder.html is not self-contained:');
    for (const p of p2) console.error('  - ' + p);
    process.exit(1);
  }
  console.log('check-offline: OK, download/pack-builder.html is self-contained.');
}
