import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

async function filesIn(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const result: string[] = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) result.push(...await filesIn(path));
    else if (/\.(js|css|html|svg|png|glb|ogg|wav)$/.test(entry.name)) result.push(path);
  }
  return result;
}
const files = await filesIn('dist');
let raw = 0, gzip = 0;
for (const file of files) {
  const data = await readFile(file); raw += data.length; gzip += gzipSync(data).length;
}
console.log(`${files.length} Dateien · ${(raw / 1e6).toFixed(2)} MB roh · ${(gzip / 1e6).toFixed(2)} MB gzip`);
if (gzip > 20_000_000) {
  console.error('Das Ziel von 20 MB komprimierten Startdaten wurde überschritten.');
  process.exitCode = 1;
}
