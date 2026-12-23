import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { cp, lstat, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join, relative, resolve, sep } from 'node:path';

interface Entry { path: string; bytes: number; sha256: string }
interface Manifest { format: 1; version: string; contentId: string; files: Entry[] }
interface Pointer { archive: string; root: string; sha256: string }
const sourcePaths = ['.github', '.gitignore', 'AGENTS.md', 'README.md', '01-Spielkonzept.md', '02-Technik.md',
  '03-Meilensteine.md', '04-Testplan.md', 'index.html', 'package.json', 'package-lock.json', 'tsconfig.json',
  'tsconfig.test.json', 'tsconfig.tools.json', 'src', 'tests', 'scripts', 'docs', 'project', 'vendor', 'public'];
const digest = (data: Buffer | string): string => createHash('sha256').update(data).digest('hex');
const portable = (path: string): string => path.split(sep).join('/');

async function entries(root: string, dir = root): Promise<Entry[]> {
  const result: Entry[] = [];
  for (const name of (await readdir(dir)).sort()) {
    const path = join(dir, name), stat = await lstat(path);
    if (stat.isSymbolicLink()) throw new Error('Verknüpfung im Paket: ' + path);
    if (stat.isDirectory()) result.push(...await entries(root, path));
    else if (stat.isFile()) {
      const data = await readFile(path);
      result.push({ path: portable(relative(root, path)), bytes: data.length, sha256: digest(data) });
    } else throw new Error('Unbekannter Dateityp: ' + path);
  }
  return result;
}
function tar(args: string[]): string {
  return execFileSync('tar', args, { encoding: 'utf8', env: { ...process.env, COPYFILE_DISABLE: '1' }, maxBuffer: 16 * 1024 * 1024 });
}
async function prepare(): Promise<void> {
  const version = (JSON.parse(await readFile('package.json', 'utf8')) as { version: string }).version;
  if (!/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/.test(version)) throw new Error('Ungültige Version.');
  const temp = await mkdtemp(join(tmpdir(), 'flutlicht-release-'));
  try {
    const packageRoot = join(temp, 'package');
    await mkdir(join(packageRoot, 'source'), { recursive: true });
    await cp('dist', join(packageRoot, 'site'), { recursive: true });
    for (const path of sourcePaths) await cp(path, join(packageRoot, 'source', path), { recursive: true });
    const files = await entries(packageRoot);
    const contentId = digest(files.map(f => `${f.path}\0${f.sha256}\n`).join('')).slice(0, 12);
    const root = `flutlicht-${version}-${contentId}`;
    const manifest: Manifest = { format: 1, version, contentId, files };
    await writeFile(join(packageRoot, 'release-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
    await rename(packageRoot, join(temp, root));
    await mkdir('artifacts', { recursive: true });
    const archive = root + '.tar.gz', output = resolve('artifacts', archive);
    // Keep an existing content-addressed release intact.
    try { await lstat(output); } catch { tar(['-czf', output + '.tmp', '-C', temp, root]); await rename(output + '.tmp', output); }
    const pointer: Pointer = { archive, root, sha256: digest(await readFile(output)) };
    await writeFile('artifacts/latest.json', JSON.stringify(pointer, null, 2) + '\n');
    console.log(`Release vorbereitet · ${output}`);
  } finally { await rm(temp, { recursive: true, force: true }); }
}
async function verify(): Promise<void> {
  const pointer = JSON.parse(await readFile('artifacts/latest.json', 'utf8')) as Pointer;
  if (basename(pointer.archive) !== pointer.archive || !/^flutlicht-[\w.-]+-[a-f0-9]{12}$/.test(pointer.root) || pointer.archive !== pointer.root + '.tar.gz') throw new Error('Ungültiger Release-Verweis.');
  const archive = resolve('artifacts', pointer.archive);
  if (digest(await readFile(archive)) !== pointer.sha256) throw new Error('Archiv-Prüfsumme stimmt nicht.');
  const names = tar(['-tzf', archive]).trim().split('\n');
  const modes = tar(['-tvzf', archive]).trim().split('\n');
  if (names.some(n => !n.startsWith(pointer.root + '/') || n.split('/').includes('..') || n.includes('\\')) || modes.some(n => !['-', 'd'].includes(n[0]))) throw new Error('Unsichere Archiveinträge.');
  const temp = await mkdtemp(join(tmpdir(), 'flutlicht-restore-'));
  try {
    tar(['-xzf', archive, '-C', temp]);
    const root = join(temp, pointer.root), manifestPath = join(root, 'release-manifest.json');
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8')) as Manifest;
    const actual = (await entries(root)).filter(f => f.path !== 'release-manifest.json');
    if (manifest.format !== 1 || JSON.stringify(actual) !== JSON.stringify(manifest.files) ||
      digest(actual.map(f => `${f.path}\0${f.sha256}\n`).join('')).slice(0, 12) !== manifest.contentId || !pointer.root.endsWith('-' + manifest.contentId)) throw new Error('Dateiprüfung fehlgeschlagen.');
    const source = join(root, 'source');
    await symlink(await realpath('node_modules'), join(source, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
    execFileSync(process.execPath, ['--experimental-strip-types', 'scripts/build.ts'], { cwd: source, stdio: 'pipe' });
    const rebuilt = await entries(join(source, 'dist')), original = await entries(join(root, 'site'));
    if (JSON.stringify(rebuilt) !== JSON.stringify(original)) throw new Error('Wiederhergestellter Build weicht vom Webpaket ab.');
    console.log(`Release geprüft · ${actual.length} Dateien · Wiederaufbau identisch.`);
  } finally { await rm(temp, { recursive: true, force: true }); }
}
const command = process.argv[2];
if (command === 'prepare') await prepare();
else if (command === 'verify') await verify();
else throw new Error('Aufruf mit prepare oder verify.');
