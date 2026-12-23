import type { ActionName, Club, Field, Quality, Settings } from './contracts.js';

export const CLUBS: Club[] = [
  { id: 'hafen', name: 'Hafen 04', short: 'H04', color: '#087f80', trim: '#a8f3d9', dark: '#06494d', city: 'Hafenviertel' },
  { id: 'rotfels', name: 'Rotfels', short: 'RLF', color: '#ed6358', trim: '#ffe1a1', dark: '#8e3233', city: 'Rotfels' },
  { id: 'nordstern', name: 'Nordstern', short: 'NST', color: '#4866c7', trim: '#d9e8ff', dark: '#273774', city: 'Nordstadt' },
  { id: 'waldheim', name: 'Waldheim', short: 'WDH', color: '#54964b', trim: '#e5f1a4', dark: '#335a30', city: 'Waldheim' },
  { id: 'sonnen', name: 'Sonnenfeld', short: 'SF', color: '#e4a032', trim: '#fff0bd', dark: '#805715', city: 'Sonnenfeld' },
  { id: 'violett', name: 'Violett 09', short: 'V09', color: '#9058b6', trim: '#efd3ff', dark: '#533070', city: 'Westviertel' },
  { id: 'silber', name: 'Silberau', short: 'SBA', color: '#a8b7c3', trim: '#f4f8ff', dark: '#515d68', city: 'Silberau' },
  { id: 'kobalt', name: 'Kobalt SC', short: 'KSC', color: '#315b94', trim: '#b8e3ff', dark: '#243d61', city: 'Kobaltstadt' }
];

export const FORMATS: Record<number, Field> = {
  3: { count: 3, length: 36, width: 24, goalWidth: 4, goalHeight: 2, halfSeconds: 120, lines: [2] },
  5: { count: 5, length: 56, width: 36, goalWidth: 5, goalHeight: 2.2, halfSeconds: 180, lines: [2, 2] },
  7: { count: 7, length: 76, width: 48, goalWidth: 6, goalHeight: 2.35, halfSeconds: 240, lines: [3, 3] },
  11: { count: 11, length: 105, width: 68, goalWidth: 7.32, goalHeight: 2.44, halfSeconds: 360, lines: [4, 3, 3] }
};
export const DEFAULT_KEYS: Record<ActionName, string> = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', sprint: 'KeyE', pass: 'KeyS', shoot: 'KeyD', through: 'KeyW', lob: 'KeyA', switch: 'KeyQ', pause: 'Escape' };
const LEGACY_KEYS: Omit<Record<ActionName, string>, 'lob'> = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', sprint: 'ShiftLeft', pass: 'KeyJ', shoot: 'KeyK', through: 'KeyL', switch: 'KeyQ', pause: 'Escape' };
export const ACTION_NAMES: Record<ActionName, string> = { up: 'Vorwärts', down: 'Rückwärts', left: 'Links', right: 'Rechts', sprint: 'Sprint', pass: 'Kurzpass / Stellen', shoot: 'Schuss / Erobern', through: 'Steilpass / Torwart', lob: 'Flanke / Grätsche', switch: 'Lauf starten / Wechseln', pause: 'Pause' };
export const DEFAULT_SETTINGS: Settings = { keys: DEFAULT_KEYS, sprintToggle: false, sound: true, effectsVolume: 65, crowdVolume: 35, quality: 'high', cameraShake: false, passAssist: true, touchMode: 'auto' };

export function readSettings(storage: Storage = globalThis.localStorage, defaultQuality: Quality = 'high'): Settings {
  const defaults = { ...DEFAULT_SETTINGS, quality: defaultQuality };
  try {
    const saved = JSON.parse(storage.getItem('flutlicht.settings') || '{}') as Partial<Omit<Settings, 'keys'>> & { keys?: Partial<Record<ActionName, string>> };
    const oldKeys = saved.keys;
    const isLegacyDefault = !!oldKeys && !oldKeys.lob && Object.entries(LEGACY_KEYS).every(([action, code]) => oldKeys[action as ActionName] === code);
    const keys = isLegacyDefault ? { ...DEFAULT_KEYS } : { ...DEFAULT_KEYS, ...oldKeys };
    if (oldKeys && !isLegacyDefault && !oldKeys.lob) {
      const used = new Set(Object.entries(keys).filter(([action]) => action !== 'lob').map(([, code]) => code));
      keys.lob = ['KeyA', 'KeyC', 'KeyV', 'KeyB', 'KeyG'].find(code => !used.has(code)) ?? 'KeyR';
    }
    const touchMode = saved.touchMode === 'on' || saved.touchMode === 'off' ? saved.touchMode : 'auto';
    return { ...defaults, ...saved, keys, touchMode };
  } catch { return { ...defaults, keys: { ...DEFAULT_KEYS } }; }
}
export function saveSettings(settings: Settings, storage: Storage = globalThis.localStorage): void {
  try { storage.setItem('flutlicht.settings', JSON.stringify(settings)); } catch { /* Storage may be disabled. */ }
}
export function keyLabel(code: string): string {
  const labels: Record<string, string> = { ShiftLeft: 'Umschalt', ShiftRight: 'Umschalt', Escape: 'Esc', Space: 'Leertaste', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };
  return labels[code] || code.replace(/^Key|^Digit/, '');
}
