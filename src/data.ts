import type { ActionName, Club, Field, Quality, Settings } from './contracts.js';

export const CLUBS: Club[] = [
  { id: 'fc-barcelona', name: 'FC Barcelona', short: 'BAR', color: '#17489c', trim: '#ad174b', dark: '#101e50', city: 'Barcelona', stadium: 'Camp Nou',
    squad: ['Joan Garcia', 'Jules Koundé', 'Pau Cubarsí', 'Ronald Araújo', 'Alejandro Balde', 'Frenkie de Jong', 'Pedri', 'Dani Olmo', 'Raphinha', 'Robert Lewandowski', 'Lamine Yamal', 'Gavi', 'Fermín López', 'Ferran Torres'] },
  { id: 'real-madrid', name: 'Real Madrid', short: 'RMA', color: '#fafafa', trim: '#26378e', dark: '#202858', city: 'Madrid', stadium: 'Bernabéu',
    squad: ['Thibaut Courtois', 'Dani Carvajal', 'Éder Militão', 'Antonio Rüdiger', 'Álvaro Carreras', 'Aurélien Tchouaméni', 'Federico Valverde', 'Jude Bellingham', 'Rodrygo', 'Vinícius Júnior', 'Kylian Mbappé', 'Arda Güler', 'Dean Huijsen', 'Trent Alexander-Arnold'] },
  { id: 'atletico-de-madrid', name: 'Atlético de Madrid', short: 'ATM', color: '#cc2036', trim: '#ffffff', dark: '#183473', city: 'Madrid', stadium: 'Metropolitano',
    squad: ['Jan Oblak', 'Nahuel Molina', 'José Giménez', 'Robin Le Normand', 'Matteo Ruggeri', 'Koke', 'Pablo Barrios', 'Álex Baena', 'Giuliano Simeone', 'Antoine Griezmann', 'Julián Álvarez', 'Alexander Sørloth', 'Marcos Llorente', 'Dávid Hancko'] },
  { id: 'real-betis', name: 'Real Betis', short: 'BET', color: '#008553', trim: '#ffffff', dark: '#054835', city: 'Sevilla', stadium: 'La Cartuja',
    squad: ['Álvaro Valles', 'Héctor Bellerín', 'Diego Llorente', 'Natan', 'Junior Firpo', 'Marc Roca', 'Pablo Fornals', 'Isco', 'Antony', 'Abde Ezzalzouli', 'Cucho Hernández', 'Marc Bartra', 'Giovani Lo Celso', 'Aitor Ruibal'] },
  { id: 'villarreal-cf', name: 'Villarreal CF', short: 'VIL', color: '#ffdf12', trim: '#194992', dark: '#112952', city: 'Villarreal', stadium: 'La Cerámica',
    squad: ['Luiz Júnior', 'Juan Foyth', 'Rafa Marín', 'Renato Veiga', 'Sergi Cardona', 'Dani Parejo', 'Santi Comesaña', 'Pape Gueye', 'Alberto Moleiro', 'Georges Mikautadze', 'Gerard Moreno', 'Nicolas Pépé', 'Ayoze Pérez', 'Santiago Mouriño'] },
  { id: 'athletic-club', name: 'Athletic Club', short: 'ATH', color: '#db2532', trim: '#ffffff', dark: '#18191b', city: 'Bilbao', stadium: 'San Mamés',
    squad: ['Unai Simón', 'Andoni Gorosabel', 'Dani Vivian', 'Aymeric Laporte', 'Yuri Berchiche', 'Mikel Jauregizar', 'Iñigo Ruiz de Galarreta', 'Oihan Sancet', 'Iñaki Williams', 'Gorka Guruzeta', 'Nico Williams', 'Álex Berenguer', 'Aitor Paredes', 'Mikel Vesga'] },
  { id: 'real-sociedad', name: 'Real Sociedad', short: 'RSO', color: '#1973ba', trim: '#ffffff', dark: '#103568', city: 'San Sebastián', stadium: 'Anoeta',
    squad: ['Álex Remiro', 'Jon Aramburu', 'Igor Zubeldia', 'Jon Martín', 'Aihen Muñoz', 'Jon Gorrotxategi', 'Carlos Soler', 'Brais Méndez', 'Takefusa Kubo', 'Ander Barrenetxea', 'Mikel Oyarzabal', 'Orri Óskarsson', 'Beñat Turrientes', 'Sergio Gómez'] },
  { id: 'sevilla-fc', name: 'Sevilla FC', short: 'SEV', color: '#f7f7f7', trim: '#ce1733', dark: '#681829', city: 'Sevilla', stadium: 'Ramón Sánchez-Pizjuán',
    squad: ['Odysseas Vlachodimos', 'José Ángel Carmona', 'César Azpilicueta', 'Kike Salas', 'Gabriel Suazo', 'Nemanja Gudelj', 'Lucien Agoumé', 'Djibril Sow', 'Rubén Vargas', 'Isaac Romero', 'Akor Adams', 'Juanlu Sánchez', 'Alexis Sánchez', 'Chidera Ejuke'] },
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
