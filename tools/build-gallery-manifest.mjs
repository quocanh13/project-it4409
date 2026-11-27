import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

const root = resolve(process.cwd());
const source = join(root, 'public');
const output = join(root, 'ui-asset-gallery', 'dist', 'source-assets');
const rasterExtensions = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp']);
const sourceExtensions = new Set(['.aseprite']);
const assets = [];
const sourceFiles = [];
function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else {
      const extension = entry.name.slice(entry.name.lastIndexOf('.')).toLowerCase();
      const path = relative(source, full).split(sep).join('/');
      if (rasterExtensions.has(extension)) assets.push(path);
      if (sourceExtensions.has(extension)) sourceFiles.push(path);
    }
  }
}
if (!existsSync(source)) throw new Error('Expected public assets directory is missing.');
walk(source); assets.sort(); sourceFiles.sort();
rmSync(output, { recursive: true, force: true }); mkdirSync(output, { recursive: true }); cpSync(source, output, { recursive: true });
const categoryFor = (path) => {
  const parts = path.split('/');
  return parts[0] === 'assets' ? (parts[1] || 'other') : (parts[0] || 'other');
};
const payload = { assets: assets.map((path) => ({ path, category: categoryFor(path) })), sourceFiles };
writeFileSync(join(root, 'ui-asset-gallery', 'dist', 'assets-manifest.js'), `window.ASSET_MANIFEST = ${JSON.stringify(payload)};\n`);
console.log(`Copied ${assets.length} browser-viewable assets and catalogued ${sourceFiles.length} source sprites.`);
