import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const rootDir = process.cwd();
const srcDir = path.join(rootDir, 'src');
const distDir = path.join(rootDir, 'dist');
const vendorPath = path.join(srcDir, 'vendor', 'mascot-engine.js');
const engineSourceDir = 'C:/Users/torre/nub-mascot-engine';
const esbuildPath = path.join(engineSourceDir, 'node_modules', 'esbuild');

// Re-bundle @nub/mascot-engine when local source + esbuild are present;
// otherwise keep the vendored bundle so CI/Cloudflare builds work standalone.
if (fs.existsSync(esbuildPath)) {
  const require = createRequire(import.meta.url);
  const esbuild = require(esbuildPath);
  const result = esbuild.buildSync({
    stdin: {
      contents: `export { MascotEngine } from './src/engine/v5/engine';`,
      resolveDir: engineSourceDir,
      loader: 'ts',
    },
    bundle: true,
    format: 'iife',
    globalName: 'NubMascotEngine',
    minify: true,
    write: false,
  });
  fs.mkdirSync(path.dirname(vendorPath), { recursive: true });
  fs.writeFileSync(vendorPath, result.outputFiles[0].text, 'utf8');
  console.log('Bundled @nub/mascot-engine ->', path.relative(rootDir, vendorPath));
} else if (!fs.existsSync(vendorPath)) {
  throw new Error('Missing vendored mascot-engine.js and local nub-mascot-engine source.');
}

fs.rmSync(distDir, { recursive: true, force: true });
fs.cpSync(srcDir, distDir, { recursive: true });

console.log('Built static site ->', path.relative(rootDir, distDir));
