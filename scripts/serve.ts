import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';

const args = process.argv.slice(2);
const production = args.includes('--dist');
const root = resolve(production ? 'dist' : '.');
const portArg = args.indexOf('--port');
const port = Number(portArg >= 0 ? args[portArg + 1] : process.env.PORT || 5173);
const ts = production ? null : (await import('typescript')).default;
const mime: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8', '.ico': 'image/x-icon'
};
const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url || '/', 'http://localhost').pathname);
    const file = resolve(root, '.' + (path === '/' ? '/index.html' : path));
    if (!file.startsWith(root + sep)) throw new Error('Invalid path');
    let data: string | Buffer;
    if (ts && path.startsWith('/src/') && path.endsWith('.js')) {
      const source = file.slice(0, -3) + '.ts';
      const code = await readFile(source, 'utf8');
      data = ts.transpileModule(code, {
        fileName: source,
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022, inlineSourceMap: true, inlineSources: true }
      }).outputText;
    } else {
      if (!(await stat(file)).isFile()) throw new Error('Not found');
      data = await readFile(file);
    }
    res.writeHead(200, {
      'Content-Type': mime[extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff'
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Nicht gefunden');
  }
});
server.listen(port, '127.0.0.1', () => {
  const address = server.address();
  console.log(`Flutlicht läuft auf http://127.0.0.1:${typeof address === 'object' && address ? address.port : port}`);
});
