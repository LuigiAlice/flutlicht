import type { ActionName, CameraView, Club, Field, Quality, Settings, TouchButtonSize, TouchHand } from './contracts.js';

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
  { id: 'rcd-espanyol', name: 'RCD Espanyol', short: 'ESP', color: '#1471b8', trim: '#f4f4f4', dark: '#18345d', city: 'Barcelona', stadium: 'RCDE Stadium',
    squad: ['Marko Dmitrović', 'Ángel Fortuño', 'Omar El Hilali', 'Fernando Calero', 'Leandro Cabrera', 'Carlos Romero', 'Urko González de Zárate', 'Edu Expósito', 'Pol Lozano', 'Tyrhys Dolan', 'Pere Milla', 'Jofre Carreras', 'Kike García', 'Roberto Fernández'] },
  { id: 'ca-osasuna', name: 'CA Osasuna', short: 'OSA', color: '#c51e31', trim: '#173a70', dark: '#511b2c', city: 'Pamplona', stadium: 'El Sadar',
    squad: ['Sergio Herrera', 'Iker Benito', 'Juan Cruz', 'Jorge Herrando', 'Lucas Torró', 'Jon Moncayola', 'Iker Muñoz', 'Raúl García', 'Aimar Oroz', 'Javi Galán', 'Víctor Muñoz', 'Rubén García', 'Ante Budimir', 'Kike Barja'] },
  { id: 'rcd-mallorca', name: 'RCD Mallorca', short: 'MAL', color: '#c31536', trim: '#ffffff', dark: '#30202a', city: 'Palma', stadium: 'Estadi Mallorca Son Moix',
    squad: ['Leo Román', 'Mateu Morey', 'Marash Kumbulla', 'Antonio Raíllo', 'Pablo Maffeo', 'Omar Mascarell', 'Samú Costa', 'Manu Morlanes', 'Dani Rodríguez', 'Sergi Darder', 'Jan Virgili', 'Mateo Joseph', 'Vedat Muriqi', 'Abdón Prats'] },
  { id: 'valencia-cf', name: 'Valencia CF', short: 'VAL', color: '#f4f1e8', trim: '#f26a21', dark: '#20243b', city: 'Valencia', stadium: 'Mestalla',
    squad: ['Stole Dimitrievski', 'Julen Agirrezabala', 'Thierry Correia', 'José Gayà', 'Unai Núñez', 'César Tárrega', 'Copete', 'Guido Rodríguez', 'Pepelu', 'Javi Guerra', 'Luis Rioja', 'Arnaut Danjuma', 'Hugo Duro', 'Umar Sadiq'] },
  { id: 'deportivo-alaves', name: 'Deportivo Alavés', short: 'ALA', color: '#1472ba', trim: '#f5f5f5', dark: '#16395e', city: 'Vitoria-Gasteiz', stadium: 'Mendizorroza',
    squad: ['Antonio Sivera', 'Facundo Garcés', 'Youssef Enríquez', 'Denis Suárez', 'Jon Pacheco', 'Antonio Blanco', 'Ángel Pérez', 'Ander Guevara', 'Pablo Ibáñez', 'Abde Rebbach', 'Ibrahim Diabate', 'Carlos Vicente', 'Mariano Díaz', 'Lucas Boyé'] },
  { id: 'rc-celta', name: 'RC Celta', short: 'CEL', color: '#8ac8e9', trim: '#183b69', dark: '#213b61', city: 'Vigo', stadium: 'Abanca-Balaídos',
    squad: ['Iván Villar', 'Carl Starfelt', 'Óscar Mingueza', 'Joseph Aidoo', 'Sergio Carreira', 'Ilaix Moriba', 'Borja Iglesias', 'Fer López', 'Ferran Jutglà', 'Iago Aspas', 'Marcos Alonso', 'Miguel Román', 'Jones El-Abdellaoui', 'Hugo Sotelo'] },
  { id: 'rayo-vallecano', name: 'Rayo Vallecano', short: 'RAY', color: '#f7f7f7', trim: '#d52a38', dark: '#292b34', city: 'Madrid', stadium: 'Campo de Fútbol de Vallecas',
    squad: ['Dani Cárdenas', 'Augusto Batalla', 'Andrei Rațiu', 'Pep Chavarría', 'Luiz Felipe', 'Pathé Ciss', 'Isi Palazón', 'Óscar Trejo', 'Alexandre Alemão', 'Pedro Díaz', 'Unai López', 'Álvaro García', 'Jorge de Frutos', 'Fran Pérez'] },
  { id: 'girona-fc', name: 'Girona FC', short: 'GIR', color: '#f6f5f0', trim: '#d32235', dark: '#441d2b', city: 'Girona', stadium: 'Estadi Montilivi',
    squad: ['Paulo Gazzaniga', 'Arnau Martínez', 'Hugo Rincón', 'Alejandro Francés', 'David López', 'Donny van de Beek', 'Fran Beltrán', 'Thomas Lemar', 'Viktor Tsygankov', 'Abel Ruiz', 'Cristhian Stuani', 'Vladyslav Vanat', 'Joel Roca', 'Yáser Asprilla'] },
  { id: 'getafe-cf', name: 'Getafe CF', short: 'GET', color: '#1263a8', trim: '#f5f5f5', dark: '#173557', city: 'Getafe', stadium: 'Estadio Coliseum',
    squad: ['Jiří Letáček', 'Dakonam Djené', 'Abdelkabir Abqar', 'David Soria', 'Luis Milla', 'Mario Martín', 'Juanmi', 'Mauro Arambarri', 'Borja Mayoral', 'Martín Satriano', 'Abu Kamara', 'Diego Rico', 'Javi Muñoz', 'Coba da Costa'] },
  { id: 'elche-cf', name: 'Elche CF', short: 'ELC', color: '#16824d', trim: '#f5f5f5', dark: '#164b37', city: 'Elche', stadium: 'Estadio Manuel Martínez Valero',
    squad: ['Matías Dituro', 'Iñaki Peña', 'Adrià Pedrosa', 'Pedro Bigas', 'Federico Redondo', 'Marc Aguado', 'André Silva', 'Rafa Mir', 'Germán Valera', 'Aleix Febas', 'Martim Neto', 'Josan', 'Álvaro Rodríguez', 'David Affengruber'] },
  { id: 'levante-ud', name: 'Levante UD', short: 'LEV', color: '#922341', trim: '#24539a', dark: '#351f42', city: 'Valencia', stadium: 'Ciutat de València',
    squad: ['Pablo Campos', 'Matías Moreno', 'Alan Matturro', 'Adrián de la Fuente', 'Unai Elgezábal', 'Diego Pampín', 'Brugui', 'Jon Ander Olasagasti', 'Iván Romero', 'Etta Eyong', 'Carlos Espí', 'Oriol Rey', 'José Luis Morales', 'Víctor García'] },
  { id: 'real-oviedo', name: 'Real Oviedo', short: 'OVI', color: '#1767ae', trim: '#f1c84f', dark: '#153759', city: 'Oviedo', stadium: 'Carlos Tartiere',
    squad: ['Horațiu Moldovan', 'Aarón Escandell', 'Eric Bailly', 'Rahim Alhassane', 'David Costas', 'Dani Calvo', 'Nacho Vidal', 'Alberto Reina', 'Kwasi Sibo', 'Ilyas Chaira', 'Santi Cazorla', 'Santiago Colombatto', 'Haissem Hassan', 'Federico Viñas'] },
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
export const DEFAULT_SETTINGS: Settings = { keys: DEFAULT_KEYS, sprintToggle: false, sound: true, effectsVolume: 65, crowdVolume: 35, quality: 'high', cameraShake: false, passAssist: true, touchMode: 'auto', cameraView: 'standard', touchButtonSize: 'standard', touchHand: 'right', replayEnabled: true };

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
    const cameraView: CameraView = saved.cameraView === 'near' || saved.cameraView === 'wide' ? saved.cameraView : 'standard';
    const touchButtonSize: TouchButtonSize = saved.touchButtonSize === 'large' ? 'large' : 'standard';
    const touchHand: TouchHand = saved.touchHand === 'left' ? 'left' : 'right';
    return { ...defaults, ...saved, keys, touchMode, cameraView, touchButtonSize, touchHand, replayEnabled: saved.replayEnabled !== false };
  } catch { return { ...defaults, keys: { ...DEFAULT_KEYS } }; }
}
export function saveSettings(settings: Settings, storage: Storage = globalThis.localStorage): void {
  try { storage.setItem('flutlicht.settings', JSON.stringify(settings)); } catch { /* Storage may be disabled. */ }
}
export function keyLabel(code: string): string {
  const labels: Record<string, string> = { ShiftLeft: 'Umschalt', ShiftRight: 'Umschalt', Escape: 'Esc', Space: 'Leertaste', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };
  return labels[code] || code.replace(/^Key|^Digit/, '');
}
