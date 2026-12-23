import { spawn, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import assert from 'node:assert/strict';

const delay = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));
type Response<T> = { value: T | { error: string; message: string } };
type Session = { sessionId: string };

async function freePort(): Promise<number> {
  const socket = createServer();
  await new Promise<void>((resolve, reject) => { socket.once('error', reject); socket.listen(0, '127.0.0.1', resolve); });
  const address = socket.address();
  if (!address || typeof address === 'string') throw new Error('Kein lokaler Port verfügbar.');
  const port = address.port;
  await new Promise<void>((resolve, reject) => socket.close(error => error ? reject(error) : resolve()));
  return port;
}

async function request<T>(base: string, path: string, method = 'GET', body?: object): Promise<T> {
  const response = await fetch(base + path, {
    method, headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(30000)
  });
  const result = await response.json() as Response<T>;
  if (!response.ok || result.value && typeof result.value === 'object' && 'error' in result.value) {
    const error = result.value as { error?: string; message?: string };
    throw new Error((error.error || 'WebDriver') + ': ' + (error.message || response.statusText));
  }
  return result.value as T;
}

if (process.platform !== 'darwin') throw new Error('Safari WebDriver benötigt macOS.');
let server: ChildProcess | undefined, driver: ChildProcess | undefined, session: string | undefined;
let base = '';
try {
  let url = process.env.SMOKE_URL;
  if (!url) {
    server = spawn(process.execPath, ['--experimental-strip-types', 'scripts/serve.ts', '--port', '0'], { stdio: ['ignore', 'pipe', 'pipe'] });
    url = await new Promise<string>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Entwicklungsserver nicht erreichbar.')), 15000);
      server!.stdout!.on('data', chunk => {
        const match = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/);
        if (match) { clearTimeout(timeout); resolve(match[0]); }
      });
      server!.once('error', reject);
    });
  }
  const port = await freePort();
  base = 'http://127.0.0.1:' + port;
  driver = spawn('/usr/bin/safaridriver', ['--port', String(port)], { stdio: 'ignore' });
  let ready = false;
  for (let i = 0; i < 50; i++) {
    try { await request(base, '/status'); ready = true; break; } catch { await delay(200); }
  }
  if (!ready) throw new Error('Safari WebDriver ist nicht erreichbar.');
  session = (await request<Session>(base, '/session', 'POST', { capabilities: { alwaysMatch: { browserName: 'safari' } } })).sessionId;
  assert.ok(session);
  const path = '/session/' + session;
  await request(base, path + '/url', 'POST', { url });
  const evaluate = async <T>(script: string): Promise<T> => request<T>(base, path + '/execute/sync', 'POST', { script, args: [] });
  const click = async (selector: string): Promise<void> => {
    const clicked = await evaluate<boolean>('const e = document.querySelector(arguments[0]); if (!e) return false; e.click(); return true;'.replace('arguments[0]', JSON.stringify(selector)));
    assert.ok(clicked, 'Element fehlt: ' + selector);
  };
  let loaded = false;
  for (let i = 0; i < 80; i++) {
    loaded = await evaluate<boolean>("return !!document.querySelector('#viewport canvas') && !!document.querySelector('#reset-cup')");
    if (loaded) break;
    await delay(250);
  }
  assert.ok(loaded, 'Spiel wurde in Safari nicht initialisiert.');
  await click('[data-mode="training"]'); await click('#start-button');
  await click('#pause-button'); await click('#state-actions .secondary-button');
  await click('[data-mode="match"]');
  assert.equal(await evaluate<boolean>("return document.querySelector('#setup-panel').classList.contains('hidden')"), false);
  console.log('Safari-Smoke-Test bestanden.');
} finally {
  if (session) await request(base, '/session/' + session, 'DELETE').catch(() => {});
  driver?.kill(); server?.kill();
}
