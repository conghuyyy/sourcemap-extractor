import path from 'node:path';
import { readFile, writeFile, chmod, mkdir } from 'node:fs/promises';

const distDir = './dist';

await mkdir(distDir, { recursive: true });

// Build only the CLI entry
await Bun.build({
  entrypoints: ['./src/cli.ts'],
  outdir: distDir,
  format: 'esm',
  target: 'node',
  naming: '[dir]/cli.js', // => dist/cli.js
});

// Ensure CLI has a shebang
const cliOutPath = path.join(distDir, 'cli.js');
let cliCode = await readFile(cliOutPath, 'utf8');

if (!cliCode.startsWith('#!')) {
  cliCode = `#!/usr/bin/env node\n${cliCode}`;
  await writeFile(cliOutPath, cliCode, 'utf8');
}

// Make it executable (mac/linux)
await chmod(cliOutPath, 0o755);

console.log('Build complete:', distDir);
