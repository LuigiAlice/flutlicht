import { cp, mkdir, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

await rm('dist', { recursive: true, force: true });
execFileSync(process.execPath, [resolve('node_modules/typescript/bin/tsc'), '-p', 'tsconfig.json'], { stdio: 'inherit' });
await mkdir('dist/src', { recursive: true });
for (const path of ['index.html', 'vendor', 'public']) await cp(path, `dist/${path}`, { recursive: true });
await cp('src/style.css', 'dist/src/style.css');
console.log('Statische Spielversion nach dist/ geschrieben.');
