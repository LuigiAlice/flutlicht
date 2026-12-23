import { spawn, type ChildProcess } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { cpus, freemem, platform, totalmem, tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as waitWithSignal } from 'node:timers/promises';

const delay = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));
const cancellation = new AbortController();
const cancel = (): void => cancellation.abort();
process.once('SIGINT', cancel);
process.once('SIGTERM', cancel);
const wait = (ms: number): Promise<void> => waitWithSignal(ms, undefined, { signal: cancellation.signal });
type Reply = { id?: number; result?: unknown; error?: { message: string } };
type Evaluation<T> = { result: { value?: T }; exceptionDetails?: unknown };

class BrowserConnection {
  private sequence = 0;
  private socket: WebSocket;
  private pending = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> }>();
  constructor(socket: WebSocket) {
    this.socket = socket;
    socket.addEventListener('message', event => {
      const reply = JSON.parse(String(event.data)) as Reply;
      if (reply.id === undefined) return;
      const request = this.pending.get(reply.id);
      if (!request) return;
      clearTimeout(request.timer); this.pending.delete(reply.id);
      if (reply.error) request.reject(new Error(reply.error.message));
      else request.resolve(reply.result);
    });
    socket.addEventListener('close', () => {
      for (const request of this.pending.values()) { clearTimeout(request.timer); request.reject(new Error('Browserverbindung geschlossen.')); }
      this.pending.clear();
    });
  }
  send<T>(method: string, params: object = {}): Promise<T> {
    const id = ++this.sequence;
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error('Browserantwort fehlt: ' + method)); }, 30000);
      this.pending.set(id, { resolve: value => resolve(value as T), reject, timer });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }
  async evaluate<T>(expression: string): Promise<T> {
    const result = await this.send<Evaluation<T>>('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true });
    if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
    return result.result.value as T;
  }
  close(): void { this.socket.close(); }
}

function listen(child: ChildProcess, pattern: RegExp, stream: 'stdout' | 'stderr'): Promise<string> {
  return new Promise((resolve, reject) => {
    let output = '';
    const timer = setTimeout(() => reject(new Error('Startzeit überschritten: ' + output.slice(-1000))), 30000);
    child[stream]?.on('data', chunk => {
      output += String(chunk);
      const match = output.match(pattern);
      if (match) { clearTimeout(timer); resolve(match[1]); }
    });
    child.once('error', error => { clearTimeout(timer); reject(error); });
    child.once('exit', code => { clearTimeout(timer); reject(new Error('Prozess beendet: ' + code + ' ' + output.slice(-1000))); });
  });
}

const args = process.argv.slice(2);
const probe = args.includes('--probe');
const smoke = args.includes('--smoke');
const requested = args.find(arg => arg.startsWith('--size='))?.split('=')[1];
const sizes = smoke ? [3] : requested ? [Number(requested)] : [3, 7, 11];
if (sizes.some(size => ![3, 7, 11].includes(size))) throw new Error('Erlaubte Spielerzahlen sind 3, 7 und 11.');
const profile = await mkdtemp(join(tmpdir(), 'flutlicht-benchmark-'));
let server: ChildProcess | undefined, browser: ChildProcess | undefined, client: BrowserConnection | undefined;
try {
  server = spawn(process.execPath, ['--experimental-strip-types', 'scripts/serve.ts', '--dist', '--port', '0'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const url = await listen(server, /(http:\/\/127\.0\.0\.1:\d+)/, 'stdout');
  const chrome = process.env.CHROME_PATH || (platform() === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
  browser = spawn(chrome, ['--headless=new', '--enable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
    '--disable-extensions', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--window-size=1600,900', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'pipe'] });
  const endpoint = await listen(browser, /DevTools listening on (ws:\/\/127\.0\.0\.1:\d+)\//, 'stderr');
  const pages = await (await fetch(endpoint.replace('ws:', 'http:') + '/json/list')).json() as { type: string; webSocketDebuggerUrl: string }[];
  const page = pages.find(p => p.type === 'page');
  if (!page) throw new Error('Browserseite fehlt.');
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise<void>((resolve, reject) => {
    socket.addEventListener('open', () => resolve(), { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  client = new BrowserConnection(socket);
  await client.send('Runtime.enable');
  await client.send('Page.enable');
  await client.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
  async function load(): Promise<void> {
    await client!.send('Page.navigate', { url: url + '/?diagnostics=1&benchmark=1' });
    for (let i = 0; i < 80; i++) {
      await wait(250);
      if (await client!.evaluate<boolean>("!!document.querySelector('#stress-start') && !!document.querySelector('#viewport canvas')").catch(() => false)) return;
    }
    throw new Error('Diagnoseansicht wurde nicht geladen.');
  }
  await load();
  const graphics = await client.evaluate<{ renderer: string; vendor: string; visibility: string; width: number; height: number }>(`(() => {
    const canvas = document.querySelector('#viewport canvas'), gl = canvas.getContext('webgl2');
    const info = gl && gl.getExtension('WEBGL_debug_renderer_info');
    return { renderer: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unbekannt',
      vendor: info ? gl.getParameter(info.UNMASKED_VENDOR_WEBGL) : 'unbekannt',
      visibility: document.visibilityState, width: canvas.width, height: canvas.height };
  })()`);
  const version = await client.send<{ product: string }>('Browser.getVersion');
  console.log(JSON.stringify({ browser: version.product, graphics, cpu: cpus()[0]?.model, memoryBytes: totalmem() }, null, 2));
  if (probe) {
    // The probe never starts a duration run.
  } else {
    if (/swiftshader|llvmpipe|software|unbekannt/i.test(graphics.renderer)) throw new Error('Keine verlässlich erkannte Hardwaregrafik. Dauerlast nicht gestartet.');
    const output = join('artifacts', 'benchmarks');
    await mkdir(output, { recursive: true });
    for (const size of sizes) {
      if (size !== sizes[0]) await load();
      // Headless Chrome can deny the Fullscreen API. Size the isolated test canvas to the viewport.
      await client.evaluate(`(() => {
        const style = document.createElement('style');
        style.textContent = '#stadium-frame {position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;min-height:0!important;max-height:none!important;border:0!important;border-radius:0!important;z-index:10!important}';
        document.head.append(style); return true;
      })()`);
      let canvas = { width: 0, height: 0 };
      for (let attempt = 0; attempt < 20; attempt++) {
        await wait(250);
        canvas = await client.evaluate<{ width: number; height: number }>(`({width: document.querySelector('#viewport canvas').width,
          height: document.querySelector('#viewport canvas').height})`);
        if (canvas.width === 1600 && canvas.height === 900) break;
      }
      if (canvas.width !== 1600 || canvas.height !== 900) throw new Error('Zeichenfläche mit 1600 × 900 fehlt: ' + JSON.stringify(canvas));
      await client.evaluate(`document.querySelector('#stress-size').value = '${size}'; document.querySelector('#stress-start').click(); true`);
      console.log(`Dauerlast ${size} gegen ${size} gestartet.`);
      let finished = false;
      let stopped = false;
      if (smoke) {
        await wait(5000);
        await client.evaluate("document.querySelector('#stress-stop').click(); true");
      }
      for (let i = 0; i < 100; i++) {
        if (!smoke) await wait(15000);
        const state = await client.evaluate<{ stopped: boolean; status: string }>(`({stopped: !document.querySelector('#stress-start').disabled, status: document.querySelector('#diagnostic-status').textContent})`);
        if (state.stopped) {
          stopped = true; finished = state.status.includes('abgeschlossen'); break;
        }
      }
      if (!stopped) throw new Error('Dauerlast hat das Zeitlimit überschritten.');
      const report = await client.evaluate<object>(`(async () => {
        let captured;
        const create = URL.createObjectURL.bind(URL), click = HTMLAnchorElement.prototype.click;
        URL.createObjectURL = blob => { captured = blob; return create(blob); };
        HTMLAnchorElement.prototype.click = function() { if (!this.download) click.call(this); };
        try { document.querySelector('#diagnostic-save').click(); return JSON.parse(await captured.text()); }
        finally { URL.createObjectURL = create; HTMLAnchorElement.prototype.click = click; }
      })()`);
      const name = (smoke ? 'smoke-' : '') + new Date().toISOString().replace(/[:.]/g, '-') + `-${size}.json`;
      await writeFile(join(output, name), JSON.stringify({ browser: version.product, browserMode: 'headless', graphics, canvas,
        cpu: cpus()[0]?.model, memoryBytes: totalmem(), freeMemoryBytes: freemem(), report }, null, 2) + '\n');
      console.log('Bericht gespeichert · ' + join(output, name));
      if (!finished && !smoke) throw new Error('Dauerlast unterbrochen. Der Teilbericht wurde gespeichert.');
    }
  }
} catch (error) {
  if (!cancellation.signal.aborted) throw error;
  console.log('Dauerlastlauf abgebrochen.');
  process.exitCode = 130;
} finally {
  client?.close(); browser?.kill(); server?.kill();
  await delay(500);
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  process.removeListener('SIGINT', cancel); process.removeListener('SIGTERM', cancel);
}
