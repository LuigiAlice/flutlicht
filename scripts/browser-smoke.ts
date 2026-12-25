import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const delay = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));
type Message = { id?: number; result?: unknown; error?: { message: string }; method?: string; params?: unknown };
type Evaluation<T> = { result: { value?: T; description?: string }; exceptionDetails?: unknown };

class Cdp {
  private socket: WebSocket;
  private sequence = 0;
  private pending = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>();
  readonly errors: string[] = [];
  constructor(socket: WebSocket) {
    this.socket = socket;
    socket.addEventListener('message', event => {
      const message = JSON.parse(String(event.data)) as Message;
      if (message.id !== undefined) {
        const request = this.pending.get(message.id);
        if (!request) return;
        this.pending.delete(message.id);
        if (message.error) request.reject(new Error(message.error.message));
        else request.resolve(message.result);
      } else if (message.method === 'Runtime.exceptionThrown') {
        this.errors.push(JSON.stringify(message.params));
      }
    });
  }
  send<T>(method: string, params: object = {}): Promise<T> {
    const id = ++this.sequence;
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, { resolve: value => resolve(value as T), reject });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }
  async evaluate<T>(expression: string): Promise<T> {
    const response = await this.send<Evaluation<T>>('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (response.exceptionDetails) throw new Error(JSON.stringify(response.exceptionDetails));
    return response.result.value as T;
  }
  async click(selector: string): Promise<void> {
    const found = await this.evaluate<boolean>(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.click(); return true; })()`);
    assert.ok(found, 'Element fehlt: ' + selector);
  }
  close(): void { this.socket.close(); }
}

function waitForOutput(child: ChildProcess, pattern: RegExp, stream: 'stdout' | 'stderr'): Promise<string> {
  return new Promise((resolve, reject) => {
    let output = '';
    const timeout = setTimeout(() => reject(new Error('Startzeit überschritten: ' + output.slice(-1200))), 30000);
    child[stream]?.on('data', chunk => {
      output += String(chunk);
      const match = output.match(pattern);
      if (match) { clearTimeout(timeout); resolve(match[1]); }
    });
    child.once('error', error => { clearTimeout(timeout); reject(error); });
    child.once('exit', code => { clearTimeout(timeout); reject(new Error('Prozess beendet: ' + code + ' ' + output.slice(-1200))); });
  });
}

let server: ChildProcess | undefined, browser: ChildProcess | undefined, client: Cdp | undefined;
const profile = await mkdtemp(join(tmpdir(), 'flutlicht-browser-'));
try {
  let url = process.env.SMOKE_URL;
  if (!url) {
    const args = ['--experimental-strip-types', 'scripts/serve.ts', '--port', '0'];
    if (process.env.SMOKE_BUILD === '1') args.push('--dist');
    server = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    url = await waitForOutput(server, /(http:\/\/127\.0\.0\.1:\d+)/, 'stdout');
  }
  const chrome = process.env.CHROME_PATH || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
  browser = spawn(chrome, [
    '--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
    '--disable-extensions', '--remote-debugging-port=0', '--user-data-dir=' + profile,
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--window-size=1440,1000', 'about:blank'
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  const endpoint = await waitForOutput(browser, /DevTools listening on (ws:\/\/127\.0\.0\.1:\d+)\//, 'stderr');
  const pages = await (await fetch(endpoint.replace('ws:', 'http:') + '/json/list')).json() as { type: string; webSocketDebuggerUrl: string }[];
  const page = pages.find(p => p.type === 'page');
  assert.ok(page, 'Chrome-Seite fehlt');
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise<void>((resolve, reject) => { socket.addEventListener('open', () => resolve(), { once: true }); socket.addEventListener('error', reject, { once: true }); });
  client = new Cdp(socket);
  await client.send('Runtime.enable'); await client.send('Page.enable');
  await client.send('Page.bringToFront');
  await client.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await client.send('Page.navigate', { url });
  let ready = false;
  for (let i = 0; i < 80; i++) {
    await delay(250);
    ready = await client.evaluate<boolean>("!!document.querySelector('#viewport canvas') && !!document.querySelector('#reset-cup')").catch(() => false);
    if (ready) break;
  }
  assert.ok(ready, 'Spiel wurde nicht initialisiert: ' + client.errors.join('\n'));
  await delay(1400);
  if (process.env.SMOKE_SCREENSHOT) {
    const shot = await client.send<{ data: string }>('Page.captureScreenshot', { format: 'png' });
    await writeFile(process.env.SMOKE_SCREENSHOT, Buffer.from(shot.data, 'base64'));
  }
  await client.click('#open-settings');
  assert.equal(await client.evaluate<boolean>("document.querySelector('#settings-dialog').open"), true);
  await client.click('#settings-dialog .close-dialog');
  await client.click('#nav-help');
  await client.click('[data-key="shoot"]');
  await client.evaluate("document.querySelector('[data-key=shoot]').focus()");
  await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'f', code: 'KeyF' });
  await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'f', code: 'KeyF' });
  let rebound = '';
  for (let i = 0; i < 20 && rebound !== 'F'; i++) {
    await delay(50); rebound = await client.evaluate<string>("document.querySelector('[data-key=shoot]').textContent");
  }
  assert.equal(rebound, 'F');
  await client.click('#reset-keys'); await client.click('#help-dialog .close-dialog');
  await client.click('[data-mode="training"]'); await client.click('#start-button');
  assert.equal(await client.evaluate<boolean>("!document.querySelector('#match-panel').classList.contains('hidden')"), true);
  await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight' });
  await delay(150);
  await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight' });
  await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'd', code: 'KeyD' });
  await delay(150);
  assert.equal(await client.evaluate<string>("document.querySelector('#charge-label').textContent"), 'Schuss');
  await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'd', code: 'KeyD' });
  await client.click('#training-reset'); await client.click('#pause-button');
  assert.equal(await client.evaluate<boolean>("document.querySelector('#state-dialog').open"), true);
  await client.click('#state-actions .primary-button'); await client.click('#pause-button');
  await client.click('#state-actions .secondary-button');
  await client.click('[data-mode="match"]');
  await client.evaluate("document.querySelector('#format').value = '7'; document.querySelector('#format').dispatchEvent(new Event('change'))");
  await client.click('#start-button');
  assert.equal(await client.evaluate<boolean>("!document.querySelector('#radar').classList.contains('hidden')"), true);
  await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'q', code: 'KeyQ' });
  await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 's', code: 'KeyS' });
  await delay(120);
  await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 's', code: 'KeyS' });
  await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'q', code: 'KeyQ' });
  let passes = '0 / 0';
  for (let i = 0; i < 40 && /\/ 0$/.test(passes); i++) {
    await delay(250);
    passes = await client.evaluate<string>("document.querySelector('#live-passes').textContent");
  }
  assert.match(passes, /\/ [1-9]/);
  await client.click('#pause-button'); await client.click('#state-actions .secondary-button');
  await client.evaluate("document.querySelector('#format').value = '11'; document.querySelector('#format').dispatchEvent(new Event('change')); document.querySelector('#tactics').value = 'attacking'; document.querySelector('#tactics').dispatchEvent(new Event('change'))");
  await client.click('#start-button'); await client.click('#pause-button');
  await client.evaluate("[...document.querySelectorAll('#state-actions button')].find(b => b.textContent === 'Auswechseln').click()");
  await client.click('[data-sub]');
  assert.equal(await client.evaluate<string>("document.querySelector('[data-sub]').textContent"), 'Stornieren');
  await client.click('[data-sub]');
  await client.evaluate("[...document.querySelectorAll('#state-actions button')].find(b => b.textContent === 'Zurück').click()");
  await client.evaluate("[...document.querySelectorAll('#state-actions button')].find(b => b.textContent === 'Zur Auswahl').click()");
  await client.evaluate("document.querySelector('#format').value = '3'; document.querySelector('#format').dispatchEvent(new Event('change'))");
  await client.click('[data-mode="cup"]'); await client.click('#start-button');
  await client.click('#pause-button'); await client.click('#state-actions .secondary-button');
  assert.equal(await client.evaluate<string>("document.querySelector('#start-button span').textContent"), 'Pokal fortsetzen');
  await client.click('[data-mode="league"]');
  assert.equal(await client.evaluate<boolean>("!document.querySelector('#league-format-row').classList.contains('hidden')"), true);
  await client.evaluate("document.querySelector('#home-team').value = '16'; document.querySelector('#home-team').dispatchEvent(new Event('change'))");
  await client.click('#start-button');
  assert.deepEqual(await client.evaluate<{ teams: number; rounds: number }>("(() => { const league = JSON.parse(localStorage.getItem('flutlicht.league')); return { teams: league.teamIds.length, rounds: league.rounds.length }; })()"), { teams: 20, rounds: 38 });
  await client.click('#pause-button'); await client.evaluate("[...document.querySelectorAll('#state-actions button')].find(button => button.textContent === 'Zur Auswahl').click()");
  await client.click('#league-table-button');
  assert.equal(await client.evaluate<number>("document.querySelectorAll('#state-content .league-table tbody tr').length"), 20);
  await client.click('#state-actions button');
  await client.click('#reset-league');
  await client.evaluate("document.querySelector('#home-team').value = '0'; document.querySelector('#home-team').dispatchEvent(new Event('change'))");
  await client.evaluate("document.querySelector('#league-format').value = 'full'; document.querySelector('#league-format').dispatchEvent(new Event('change'))");
  await client.click('#start-button');
  assert.deepEqual(await client.evaluate<{ teams: number; rounds: number }>("(() => { const league = JSON.parse(localStorage.getItem('flutlicht.league')); return { teams: league.teamIds.length, rounds: league.rounds.length }; })()"), { teams: 20, rounds: 38 });
  await client.click('#pause-button'); await client.evaluate("[...document.querySelectorAll('#state-actions button')].find(button => button.textContent === 'Zur Auswahl').click()");
  await client.click('#reset-league');
  await client.evaluate("document.querySelector('#home-team').value = '0'; document.querySelector('#home-team').dispatchEvent(new Event('change'))");
  await client.click('#start-button');
  assert.deepEqual(await client.evaluate<{ teams: number; rounds: number }>("(() => { const league = JSON.parse(localStorage.getItem('flutlicht.league')); return { teams: league.teamIds.length, rounds: league.rounds.length }; })()"), { teams: 8, rounds: 7 });
  await client.click('#pause-button'); await client.evaluate("[...document.querySelectorAll('#state-actions button')].find(button => button.textContent === 'Zur Auswahl').click()");
  await client.click('#league-table-button');
  assert.equal(await client.evaluate<number>("document.querySelectorAll('#state-content .league-table tbody tr').length"), 8);
  await client.click('#state-actions button');
  const completed = await client.evaluate<number>(`(async () => {
    const { Match } = await import(new URL('src/simulation.js', document.baseURI).href);
    let finished = 0;
    for (const size of [3, 3, 3, 3, 3, 5, 7, 11]) {
      const match = new Match({ size, difficulty: size === 7 ? 'hard' : 'normal' });
      for (let step = 0; step < 50000 && match.phase !== 'finished'; step++) {
        match.controlled = -1;
        match.step();
        if (match.phase === 'halftime') match.nextHalf();
        match.drainEvents();
      }
      if (match.phase === 'finished') finished++;
    }
    return finished;
  })()`);
  assert.equal(completed, 8, 'Vollständige simulierte Partien aller Feldgrößen');
  await client.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false });
  assert.equal(await client.evaluate<boolean>('document.documentElement.scrollWidth <= innerWidth'), true, 'Horizontales Scrollen auf schmalem Bildschirm');
  if (process.env.SMOKE_SKIP_STRESS !== '1') {
    await client.send('Page.navigate', { url: url + '?diagnostics=1' });
    let diagnosticsReady = false;
    for (let i = 0; i < 80; i++) {
      await delay(250);
      diagnosticsReady = await client.evaluate<boolean>("!!document.querySelector('.diagnostics-panel') && !!document.querySelector('#reset-cup')").catch(() => false);
      if (diagnosticsReady) break;
    }
    assert.ok(diagnosticsReady, 'Diagnoseansicht fehlt');
    await client.click('#stress-start');
    assert.equal(await client.evaluate<boolean>("document.querySelector('#stress-start').disabled"), true);
    await client.click('#stress-stop');
    assert.equal(await client.evaluate<boolean>("document.querySelector('#stress-start').disabled"), false);
    assert.match(await client.evaluate<string>("document.querySelector('#diagnostic-status').textContent"), /unterbrochen/);
  }
  await client.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await client.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await client.send('Page.navigate', { url });
  let touchReady = false;
  for (let i = 0; i < 80; i++) {
    await delay(250);
    touchReady = await client.evaluate<boolean>("!!document.querySelector('#reset-cup') && !!document.querySelector('#viewport canvas')").catch(() => false);
    if (touchReady) break;
  }
  assert.ok(touchReady, 'Mobile Spielansicht fehlt');
  const scale = (): Promise<number> => client!.evaluate<number>('window.visualViewport?.scale ?? 1');
  const initialScale = await scale();
  await client.send('Input.synthesizePinchGesture', { x: 195, y: 200, scaleFactor: 1.6, relativeSpeed: 600, gestureSourceType: 'touch' });
  await delay(200);
  assert.ok(Math.abs(await scale() - initialScale) < 0.01, 'Touch-Geste hat die Browser-Skalierung verändert');
  assert.ok(await client.evaluate<boolean>("parseFloat(getComputedStyle(document.querySelector('#format')).fontSize) >= 16"), 'Mobile Auswahlfelder können Browser-Zoom auslösen');
  await client.click('[data-mode="training"]'); await client.click('#start-button');
  assert.equal(await client.evaluate<boolean>("document.body.classList.contains('touch-playing') && !document.querySelector('#touch-controls').classList.contains('hidden')"), true);
  if (process.env.SMOKE_TOUCH_SCREENSHOT) {
    await delay(500);
    const shot = await client.send<{ data: string }>('Page.captureScreenshot', { format: 'png' });
    await writeFile(process.env.SMOKE_TOUCH_SCREENSHOT, Buffer.from(shot.data, 'base64'));
  }
  const centers = await client.evaluate<{ stick: { x: number; y: number }; shoot: { x: number; y: number }; width: number }>(`(() => {
    const center = selector => { const r = document.querySelector(selector).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
    return { stick: center('#touch-stick'), shoot: center('[data-touch=shoot]'), width: document.documentElement.scrollWidth };
  })()`);
  assert.ok(centers.width <= 390, 'Touch-Ansicht scrollt horizontal');
  const stick = { ...centers.stick, id: 1 }, shoot = { ...centers.shoot, id: 2 };
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [stick] });
  const moved = { ...stick, x: stick.x + 36 };
  await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [moved] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [moved, shoot] });
  await delay(250);
  assert.equal(await client.evaluate<boolean>("document.querySelector('#touch-stick').classList.contains('pressed') && document.querySelector('[data-touch=shoot]').classList.contains('pressed')"), true);
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  let shots = '0';
  for (let i = 0; i < 20 && shots === '0'; i++) {
    await delay(250); shots = await client.evaluate<string>("document.querySelector('#live-shots').textContent");
  }
  assert.equal(shots, '1', 'Touch-Schuss wurde nicht ausgeführt');
  const sprint = await client.evaluate<{ x: number; y: number }>(`(() => { const r = document.querySelector('[data-touch=sprint]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...sprint, id: 3 }] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  assert.equal(await client.evaluate<string>("document.querySelector('[data-touch=sprint]').getAttribute('aria-pressed')"), 'true');
  await client.send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
  await delay(250);
  assert.equal(await client.evaluate<boolean>("matchMedia('(orientation: landscape)').matches && document.querySelector('#touch-stick').getBoundingClientRect().width > 0"), true);
  await client.click('#scene-reset'); await client.click('#pause-button');
  assert.equal(await client.evaluate<boolean>("document.querySelector('#state-dialog').open && document.querySelector('#touch-controls').classList.contains('hidden')"), true);
  await client.click('#state-actions .secondary-button');
  assert.equal(await client.evaluate<boolean>("!document.body.classList.contains('touch-playing')"), true);
  assert.deepEqual(client.errors, [], 'Browserfehler');
  console.log('Browserprüfung bestanden: Steuerung, Touch in Hoch- und Querformat, Taktik, Wechsel, Pokal, Mini-Liga, 20-Team-Liga und acht simulierte Partien.' + (process.env.SMOKE_SKIP_STRESS === '1' ? '' : ' Dauerlaststart geprüft.'));
} finally {
  client?.close(); browser?.kill(); server?.kill();
  await delay(500);
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
