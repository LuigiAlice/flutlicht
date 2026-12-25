import { keyLabel } from './data.js';
import type { Action, ActionName, Input, Settings } from './contracts.js';

const actionKeys = (settings: Settings): ActionName[] => Object.keys(settings.keys) as ActionName[];

export function chargeDetails(moveX: number, moveZ: number, charge: number): { direction: string; power: number } {
  const direction = Math.hypot(moveX, moveZ) < 0.12 ? 0 : (Math.round(Math.atan2(moveZ, moveX) / (Math.PI / 4)) + 8) % 8;
  return { direction: ['Vorwärts', 'Vorwärts rechts', 'Rechts', 'Rückwärts rechts', 'Rückwärts', 'Rückwärts links', 'Links', 'Vorwärts links'][direction], power: Math.round(Math.max(0, Math.min(1, charge)) * 100) };
}

export class Controls {
  settings: Settings;
  onPause: () => void;
  keys = new Set<string>();
  actions: Action[] = [];
  held = new Map<ActionName, number>();
  padPrev: boolean[] = [];
  enabled = false;
  sprintLatch = false;
  private oneTwo = false;
  private sources = new Map<ActionName, Set<string>>();
  private touchX = 0;
  private touchZ = 0;
  private touchButtons = new Set<ActionName>();
  private touchSprint = false;
  onClear: (() => void) | null = null;
  onEnabledChange: (() => void) | null = null;
  capture: ((code: string) => void) | null = null;
  constructor(settings: Settings, onPause: () => void) {
    this.settings = settings; this.onPause = onPause;
    this.keys = new Set(); this.actions = []; this.held = new Map(); this.padPrev = [];
    this.enabled = false; this.sprintLatch = false; this.capture = null;
    window.addEventListener('keydown', e => this.keydown(e));
    window.addEventListener('keyup', e => this.keyup(e));
    window.addEventListener('blur', () => this.clear());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.clear(); });
  }
  clear(): void {
    this.keys.clear(); this.held.clear(); this.sources.clear(); this.touchButtons.clear();
    this.touchX = 0; this.touchZ = 0; this.touchSprint = false;
    this.actions.length = 0; this.padPrev = []; this.sprintLatch = false; this.oneTwo = false;
    this.onClear?.();
  }
  setEnabled(value: boolean): void { this.enabled = value; this.clear(); this.onEnabledChange?.(); }
  setTouchMove(x: number, z: number): void {
    this.touchX = this.enabled ? Math.max(-1, Math.min(1, x)) : 0;
    this.touchZ = this.enabled ? Math.max(-1, Math.min(1, z)) : 0;
  }
  setTouchAction(action: ActionName, down: boolean, cancelled = false): void {
    if (down) {
      if (!this.enabled || this.touchButtons.has(action)) return;
      this.touchButtons.add(action);
      if (action === 'sprint') this.touchSprint = !this.touchSprint;
      else this.press(action, 'touch');
    } else {
      if (!this.touchButtons.delete(action)) return;
      if (action !== 'sprint') this.release(action, 'touch', cancelled);
    }
  }
  get touchSprintEnabled(): boolean { return this.touchSprint; }
  resetTouch(): void {
    for (const action of [...this.touchButtons]) this.setTouchAction(action, false, true);
    this.touchX = 0; this.touchZ = 0; this.touchSprint = false;
  }
  listenForKey(callback: (code: string) => void): void { this.clear(); this.capture = callback; }
  cancelCapture() { this.capture = null; }
  keydown(e: KeyboardEvent): void {
    if (this.capture) {
      e.preventDefault(); e.stopPropagation();
      if (e.repeat) return;
      const cb = this.capture; this.capture = null; cb(e.code); return;
    }
    const keys = this.settings.keys;
    const action = actionKeys(this.settings).find(k => keys[k] === e.code || k === 'sprint' && /^Shift/.test(keys[k]) && /^Shift/.test(e.code));
    if (!action || !this.enabled) return;
    e.preventDefault();
    if (e.repeat || this.keys.has(e.code)) return;
    this.keys.add(e.code); this.press(action, 'key:' + e.code);
  }
  keyup(e: KeyboardEvent): void {
    const action = actionKeys(this.settings).find(k => this.settings.keys[k] === e.code || k === 'sprint' && /^Shift/.test(this.settings.keys[k]) && /^Shift/.test(e.code));
    this.keys.delete(e.code);
    if (action) this.release(action, 'key:' + e.code);
  }
  press(action: ActionName, source: string): void {
    const sources = this.sources.get(action) ?? new Set<string>();
    if (sources.has(source)) return;
    const alreadyHeld = sources.size > 0;
    sources.add(source); this.sources.set(action, sources);
    if (alreadyHeld) return;
    if (action === 'pause') { this.onPause(); return; }
    if (action === 'switch') {
      this.held.set(action, performance.now()); this.actions.push({ type: 'switch' }); return;
    }
    if (action === 'sprint') { if (this.settings.sprintToggle) this.sprintLatch = !this.sprintLatch; return; }
    if (['pass', 'shoot', 'through', 'lob'].includes(action) && !this.held.has(action)) {
      if (action === 'pass') this.oneTwo = this.held.has('switch');
      this.held.set(action, performance.now());
    }
  }
  release(action: ActionName, source: string, cancelled = false): void {
    const sources = this.sources.get(action);
    if (!sources?.delete(source)) return;
    if (sources.size) return;
    this.sources.delete(action);
    if (cancelled) { this.held.delete(action); if (action === 'pass') this.oneTwo = false; return; }
    if (!this.held.has(action)) return;
    if (action === 'switch') { this.held.delete(action); return; }
    const charge = Math.min(1, Math.max(0.13, (performance.now() - (this.held.get(action) ?? 0)) / 900));
    this.held.delete(action);
    if (this.enabled && (action === 'pass' || action === 'shoot' || action === 'through' || action === 'lob')) {
      this.actions.push({ type: action, charge, oneTwo: action === 'pass' && (this.oneTwo || this.held.has('switch')) });
    }
    if (action === 'pass') this.oneTwo = false;
  }
  pollPad(): [number, number, boolean] {
    const pad = Array.from(navigator.getGamepads?.() || []).find(Boolean);
    const map: Record<number, ActionName> = { 0: 'pass', 1: 'shoot', 2: 'lob', 3: 'through', 4: 'switch', 9: 'pause' };
    if (!pad) {
      for (const [index, action] of Object.entries(map)) this.release(action, 'pad:' + index, true);
      this.padPrev = []; return [0, 0, false];
    }
    for (const [index, action] of Object.entries(map)) {
      const i = Number(index), down = !!pad.buttons[i]?.pressed;
      if (down && !this.padPrev[i]) this.press(action, 'pad:' + i);
      if (!down && this.padPrev[i]) this.release(action, 'pad:' + i);
      this.padPrev[i] = down;
    }
    const dead = (n: number): number => Math.abs(n || 0) > 0.18 ? n : 0;
    return [dead(pad.axes[0]), dead(pad.axes[1]), !!pad.buttons[7]?.pressed];
  }
  sample(): Input {
    if (!this.enabled) return {};
    const keys = this.settings.keys, down = (action: ActionName): boolean => this.keys.has(keys[action]) || action === 'sprint' && [...this.keys].some(k => /^Shift/.test(k)) && /^Shift/.test(keys.sprint);
    const [px, pz, ps] = this.pollPad();
    const x = Number(down('right')) - Number(down('left')) + px + this.touchX;
    const z = Number(down('down')) - Number(down('up')) + pz + this.touchZ;
    return { moveX: Math.max(-1, Math.min(1, x)), moveZ: Math.max(-1, Math.min(1, z)),
      sprint: (this.settings.sprintToggle ? this.sprintLatch : down('sprint')) || ps || this.touchSprint,
      contain: this.held.has('pass'), actions: this.actions.splice(0) };
  }
  get charge(): { action: ActionName; value: number } | null {
    for (const action of ['shoot', 'pass', 'through', 'lob'] as const) if (this.held.has(action)) {
      return { action, value: Math.min(1, (performance.now() - (this.held.get(action) ?? 0)) / 900) };
    }
    return null;
  }
  label(action: ActionName): string { return keyLabel(this.settings.keys[action]); }
}

export class GameAudio {
  settings: Settings;
  context: AudioContext | null = null;
  crowd: AudioBufferSourceNode | null = null;
  crowdGain: GainNode | null = null;
  constructor(settings: Settings) { this.settings = settings; }
  unlock(): void {
    if (!this.settings.sound) return;
    try {
      if (!this.context) {
        this.context = new AudioContext();
        const c = this.context, buffer = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
        const data = buffer.getChannelData(0);
        let last = 0;
        for (let i = 0; i < data.length; i++) { last = (last + (Math.random() * 2 - 1) * 0.025) / 1.025; data[i] = last * 2.8; }
        const source = c.createBufferSource(); source.buffer = buffer; source.loop = true;
        const filter = c.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 650;
        this.crowdGain = c.createGain(); this.crowdGain.gain.value = 0;
        source.connect(filter).connect(this.crowdGain).connect(c.destination); source.start(); this.crowd = source;
      }
      if (this.context.state === 'suspended') this.context.resume().catch(() => {});
    } catch { /* Audio is optional when unavailable. */ }
  }
  ambience(active: boolean, excitement = false): void {
    if (!this.crowdGain || !this.context) return;
    const value = active && this.settings.sound ? this.settings.crowdVolume / 100 * (excitement ? 0.5 : 0.22) : 0;
    this.crowdGain.gain.setTargetAtTime(value, this.context.currentTime, 0.3);
  }
  play(type: string, strength = 1): void {
    if (!this.context || !this.settings.sound) return;
    const c = this.context, t = c.currentTime, volume = this.settings.effectsVolume / 100;
    const tones: Record<string, [number, number, number]> = { pass: [160, 75, 0.07], shoot: [115, 48, 0.14], touch: [110, 75, 0.05],
      tackle: [95, 55, 0.12], post: [720, 340, 0.2], save: [180, 90, 0.14],
      goal: [420, 720, 0.55], kickoff: [780, 560, 0.17], halftime: [760, 420, 0.4],
      finished: [760, 420, 0.4], foul: [800, 570, 0.23], restart: [600, 470, 0.12] };
    const tone = tones[type]; if (!tone) return;
    const osc = c.createOscillator(), gain = c.createGain();
    osc.type = ['goal', 'kickoff', 'halftime', 'finished', 'foul'].includes(type) ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(tone[0], t); osc.frequency.exponentialRampToValueAtTime(tone[1], t + tone[2]);
    gain.gain.setValueAtTime(Math.max(0.001, volume * Math.min(1, strength) * 0.17), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + tone[2]);
    osc.connect(gain).connect(c.destination); osc.start(t); osc.stop(t + tone[2] + 0.01);
  }
}
