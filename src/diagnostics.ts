import type { Quality } from './contracts.js';

export interface MeasurementContext {
  mode: string; size: number; quality: Quality; phase: string; scenario?: 'spiel' | 'dauerlast';
}
interface Series {
  context: MeasurementContext; frames: number[]; startedAt: string; lastAt: string; cursor: number; count: number; elapsedMs: number;
  heapStart: number | null; heapEnd: number | null; heapPeak: number | null;
}
interface Summary {
  context: MeasurementContext; startedAt: string; lastAt: string; frames: number;
  averageFps: number; p95FrameMs: number; slowestFivePercentMs: number;
  within60FpsPercent: number; within30FpsPercent: number; elapsedMs: number;
  heapBytes: { start: number | null; end: number | null; peak: number | null };
}
interface DurationRun { size: number; requestedMs: number; elapsedMs: number; completed: boolean; startedAt: string; interruption?: string }
const heap = (): number | null => (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? null;
const duration = (ms: number): string => `${String(Math.floor(ms / 60000)).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
export class Diagnostics {
  readonly enabled = new URLSearchParams(location.search).get('diagnostics') === '1';
  readonly automated = this.enabled && navigator.webdriver && new URLSearchParams(location.search).get('benchmark') === '1';
  private series = new Map<string, Series>();
  private previous = 0;
  private panel: HTMLElement | null = null;
  private status: HTMLElement | null = null;
  private run: DurationRun | null = null;
  private running = false;
  private startButton: HTMLButtonElement | null = null;
  private stopButton: HTMLButtonElement | null = null;
  constructor(start: (size: number) => void, stop: () => void) {
    if (!this.enabled) return;
    this.panel = document.createElement('section');
    this.panel.className = 'diagnostics-panel';
    this.panel.innerHTML = `<strong>Bildzeitmessung</strong><span id="diagnostic-status">Warte auf eine Partie</span>
      <label>Spieler pro Team <select id="stress-size"><option value="3">3</option><option value="7">7</option><option value="11">11</option></select></label>
      <button type="button" class="secondary-button" id="stress-start">20-Minuten-Test starten</button>
      <button type="button" class="secondary-button" id="stress-stop" disabled>Test stoppen</button>
      <button type="button" class="secondary-button" id="diagnostic-save">Messung speichern</button>`;
    document.querySelector('.main')?.append(this.panel);
    this.status = this.panel.querySelector('#diagnostic-status');
    this.startButton = this.panel.querySelector('#stress-start'); this.stopButton = this.panel.querySelector('#stress-stop');
    this.startButton?.addEventListener('click', () => start(Number(this.panel?.querySelector<HTMLSelectElement>('#stress-size')?.value || 3)));
    this.stopButton?.addEventListener('click', stop);
    this.panel.querySelector('#diagnostic-save')?.addEventListener('click', () => this.download());
    document.addEventListener('visibilitychange', () => { this.previous = 0; });
  }
  beginStress(size: number): void {
    if (!this.enabled) return;
    this.series.clear(); this.previous = 0; this.running = true;
    this.run = { size, requestedMs: 1200000, elapsedMs: 0, completed: false, startedAt: new Date().toISOString() };
    if (this.startButton) this.startButton.disabled = true;
    if (this.stopButton) this.stopButton.disabled = false;
  }
  progress(ms: number): void { if (this.run && this.running) this.run.elapsedMs = ms; }
  endStress(completed: boolean, interruption?: string): void {
    if (!this.run) return;
    this.run.completed = completed; this.running = false; this.previous = 0;
    if (interruption) this.run.interruption = interruption;
    if (this.startButton) this.startButton.disabled = false;
    if (this.stopButton) this.stopButton.disabled = true;
    if (this.status) this.status.textContent = `${completed ? 'Dauerlasttest abgeschlossen' : 'Dauerlasttest unterbrochen'} · ${duration(this.run.elapsedMs)}${interruption ? ' · ' + interruption : ''}`;
  }
  frame(now: number, context: MeasurementContext | null): void {
    if (!this.enabled) return;
    if (!context || document.hidden) { this.previous = 0; return; }
    if (!this.previous) { this.previous = now; return; }
    const delta = now - this.previous;
    this.previous = now;
    if (delta <= 0) return;
    const key = [context.scenario ?? 'spiel', context.mode, context.size, context.quality].join('/');
    const date = new Date().toISOString();
    let series = this.series.get(key);
    if (!series) {
      const memory = heap();
      series = { context: { ...context }, frames: [], startedAt: date, lastAt: date, cursor: 0, count: 0, elapsedMs: 0, heapStart: memory, heapEnd: memory, heapPeak: memory };
      this.series.set(key, series);
    }
    series.elapsedMs += delta; series.count++;
    if (series.frames.length < 300000) series.frames.push(delta);
    else { series.frames[series.cursor] = delta; series.cursor = (series.cursor + 1) % series.frames.length; }
    if (series.count % 60 === 0) series.lastAt = date;
    if (this.status && series.count % 60 === 0) {
      const memory = heap();
      if (memory !== null) { series.heapEnd = memory; series.heapPeak = Math.max(series.heapPeak ?? 0, memory); }
      const recent = series.frames.slice(-120);
      const fps = Math.round(1000 * recent.length / recent.reduce((a, b) => a + b, 0));
      this.status.textContent = `${fps} Bilder/s · ${this.running && this.run ? duration(this.run.elapsedMs) + ' / 20:00' : series.frames.length + ' Bilder'}`;
    }
  }
  summaries(): Summary[] {
    return [...this.series.values()].filter(s => s.frames.length > 0).map(s => {
      const sorted = [...s.frames].sort((a, b) => a - b);
      const total = sorted.reduce((a, b) => a + b, 0);
      const tail = sorted.slice(Math.floor(sorted.length * 0.95));
      const round = (n: number): number => Math.round(n * 100) / 100;
      return {
        context: s.context, startedAt: s.startedAt, lastAt: s.lastAt, frames: s.count, elapsedMs: round(s.elapsedMs),
        heapBytes: { start: s.heapStart, end: s.heapEnd, peak: s.heapPeak },
        averageFps: round(1000 * sorted.length / total),
        p95FrameMs: round(sorted[Math.max(0, Math.ceil(sorted.length * 0.95) - 1)]),
        slowestFivePercentMs: round(tail.reduce((a, b) => a + b, 0) / tail.length),
        within60FpsPercent: round(sorted.filter(n => n <= 16.7).length / sorted.length * 100),
        within30FpsPercent: round(sorted.filter(n => n <= 33.3).length / sorted.length * 100)
      };
    });
  }
  private download(): void {
    const report = {
      version: 2, createdAt: new Date().toISOString(), userAgent: navigator.userAgent, durationRun: this.run,
      viewport: { width: innerWidth, height: innerHeight, pixelRatio: devicePixelRatio },
      measurements: this.summaries()
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = url; link.download = 'flutlicht-bildzeiten.json'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
