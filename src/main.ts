import { CLUBS, FORMATS, DEFAULT_KEYS, ACTION_NAMES, readSettings, saveSettings, keyLabel } from './data.js';
import { Match, STEP } from './simulation.js';
import { Stadium } from './stadium.js';
import { Controls, GameAudio, chargeDetails } from './controls.js';
import { TouchControls, useTouchControls } from './touch-controls.js';
import { loadCup, saveCup, createCup, cupFixture, finishCupFixture, roundName, Shootout } from './cup.js';
import { createLeague, expandLeague, finishLeagueRound, leagueTable, loadLeague, prepareLeagueFixture, saveLeague } from './league.js';
import { Diagnostics } from './diagnostics.js';
import { bindReplaySkipButton, isReplaySkipKey, replayGamepadSkip } from './replay-controls.js';
import type { ActionName, Club, Cup, Difficulty, Formation, GoalReplay, Input, League, LeagueFixture, OpponentProfile, Quality, ReplayFrame, Setup, SetupMode, TacticStyle, TouchMode, CameraView, TouchButtonSize, TouchHand } from './contracts.js';

type SelectId = 'home-team' | 'away-team' | 'format' | 'difficulty' | 'opponent-profile' | 'league-format' | 'opt-quality' | 'opt-touch' | 'opt-camera-view' | 'opt-touch-size' | 'opt-touch-hand' | 'away-kit' | 'formation' | 'tactics';
type InputId = 'opt-sound' | 'opt-effects' | 'opt-crowd' | 'opt-sprint' | 'opt-assist' | 'opt-shake' | 'opt-replay';
type DialogId = 'help-dialog' | 'settings-dialog' | 'state-dialog';
type ButtonId = 'start-button' | 'sound-toggle';
type ButtonSpec = [label: string, handler: () => void, primary?: boolean];
function $(id: SelectId): HTMLSelectElement;
function $(id: InputId): HTMLInputElement;
function $(id: DialogId): HTMLDialogElement;
function $(id: 'radar'): HTMLCanvasElement;
function $(id: ButtonId): HTMLButtonElement;
function $(id: string): HTMLElement;
function $(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Element fehlt: ${id}`);
  return element;
}
const show = (el: HTMLElement, visible = true): void => { el.classList.toggle('hidden', !visible); };
const icon = (name: string): string => `<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;
// Safari exposes pinch gestures separately from Pointer Events.
for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(type, event => { if (event.cancelable) event.preventDefault(); }, { passive: false });
}
document.addEventListener('touchmove', event => {
  if (event.touches.length > 1 && event.cancelable) event.preventDefault();
}, { passive: false });
const coarsePointer = window.matchMedia('(pointer: coarse)');
const anyCoarsePointer = window.matchMedia('(any-pointer: coarse)');
const touchDevice = useTouchControls('auto', coarsePointer.matches || anyCoarsePointer.matches, navigator.maxTouchPoints || 0, window.innerWidth);
const settings = readSettings(undefined, touchDevice ? 'medium' : 'high');
const config: Setup = { mode: 'match', size: 3, home: 0, away: 1, difficulty: 'normal', formation: '442', tactics: 'balanced', opponentProfile: 'possession', awayKit: false };
const audio = new GameAudio(settings);
const diagnostics = new Diagnostics(size => startStress(size), () => stopStress(false, 'Manuell gestoppt'));
let controls: Controls, stadium: Stadium | null = null, game: Match, preview: Match | null = null;
let touchControls: TouchControls | null = null;
let session = false, cup: Cup | null = loadCup(), league: League | null = loadLeague(), shootout: Shootout | null = null;
let leagueFormat: 'mini' | 'full' = 'mini';
let goalReplay: { data: GoalReplay; startedAt: number } | null = null, replayGamepadPressed = false;
let accumulator = 0, lastTime = 0, lastDraw = 0, lastPanel = 0, messageUntil = 0, stateKind = '', stateHandled = false;
let lastInput: Input = {};
let crowdUntil = 0;
let stress: { previous: number; elapsedMs: number; setup: Setup; size: number } | null = null;
let settingsPause = false;
const stateDialog = $('state-dialog');

function crest(club: Club): string {
  const shape = club.id === 'real-sociedad' ? '<path d="M17 37 26 19l7 10 5-7 10 15Z" fill="var(--trim)"/><path d="m25 40 7-6 7 6" fill="none" stroke="var(--trim)" stroke-width="2"/>' :
    club.id === 'athletic-club' ? '<path d="M32 17v25m-9-17 9-6 9 6m-20 8c0 11 8 15 11 16 4-1 12-5 12-16m-12 9c-5 0-8-3-10-6m10 6c5 0 8-3 10-6" fill="none" stroke="var(--trim)" stroke-width="2.7" stroke-linecap="round"/><circle cx="32" cy="17" r="3" fill="var(--trim)"/>' :
    '<path d="m32 16 4 12 13 1-10 8 4 12-11-7-11 7 4-12-10-8 13-1Z" fill="var(--trim)"/>';
  return `<svg viewBox="0 0 64 66" style="--trim:${club.trim}" aria-hidden="true">
    <path d="M32 2 59 10v22c0 14-10 24-27 31C15 56 5 46 5 32V10Z" fill="${club.dark}" stroke="${club.trim}" stroke-width="2"/>
    <path d="M32 7 54 14v18c0 11-8 20-22 26C18 52 10 43 10 32V14Z" fill="${club.color}"/>
    <path d="m10 20 44 14v-7L10 13Zm2 19 34 11 5-5-41-14Z" fill="${club.dark}" opacity=".28"/>
    ${shape}<path d="M20 53h24" stroke="${club.trim}" stroke-width="1.5" opacity=".8"/></svg>`;
}
function refreshTeams() {
  $('home-team').value = String(config.home); $('away-team').value = String(config.away);
  $('home-crest').innerHTML = crest(CLUBS[config.home]); $('away-crest').innerHTML = crest(CLUBS[config.away]);
}
for (const id of ['home-team', 'away-team']) {
  $(id).innerHTML = CLUBS.map((c, i) => `<option value="${i}">${c.name}</option>`).join('');
}
function updatePreview() {
  if (session) return;
  preview = new Match({ ...config, size: config.mode === 'training' ? 3 : config.size, mode: config.mode === 'training' ? 'training' : 'match' });
  if (config.mode !== 'training' && config.size === 3) {
    const positions: Record<number, [number, number, number]> = { 1: [-5.7, 4.2, 0.1], 2: [-1.4, 0.8, 0.05], 21: [5.5, -2.7, Math.PI], 22: [7.2, 4, Math.PI] };
    for (const p of preview.players) if (positions[p.id]) [p.x, p.z, p.angle] = positions[p.id];
    preview.controlled = 2; Object.assign(preview.ball, { x: -0.65, z: 0.85, owner: 2, lastTouch: 2 });
  }
  stadium?.clearActors();
  const field = FORMATS[config.mode === 'training' ? 3 : config.size];
  $('stadium-name').textContent = config.mode === 'training' ? 'Trainingsplatz' : CLUBS[config.home].stadium;
  $('stadium-detail').innerHTML = `${CLUBS[config.home].city} <span>·</span> ${field.length} × ${field.width} m`;
}
function cupOpponent(): number {
  const f = cup && cupFixture(cup);
  return f && cup ? (f.teams.find(t => t !== cup!.home) ?? config.away) : config.away;
}
function clubIndex(id: string): number { return CLUBS.findIndex(club => club.id === id); }
function leagueFixture(): LeagueFixture | null {
  if (!league || league.finished) return null;
  return prepareLeagueFixture(league);
}
function leagueOpponent(): number | null {
  if (!league) return null;
  const fixture = leagueFixture();
  if (!fixture) return null;
  const opponent = fixture.teams.find(team => team !== league!.userTeam);
  return opponent ? clubIndex(opponent) : null;
}
function updateSetup() {
  const previousAway = config.away;
  if (config.mode === 'cup' && cup && !cup.finished) {
    config.home = cup.home; config.size = cup.size; config.away = cupOpponent();
  } else if (config.mode === 'cup') {
    if (config.home >= 8) config.home = 0;
    config.away = CLUBS.findIndex((_, i) => i !== config.home);
  } else if (config.mode === 'league' && league) {
    const user = clubIndex(league.userTeam);
    if (user >= 0) {
      config.home = user; config.size = league.size;
      config.away = leagueOpponent() ?? CLUBS.findIndex((_, i) => i !== user);
    } else league = null;
  } else if (config.mode === 'league' && config.home >= 8) {
    leagueFormat = 'full';
  }
  if (config.home === config.away) config.away = (config.home + 1) % CLUBS.length;
  if (config.away !== previousAway) chooseContrastingKit();
  const teamOptions = config.mode === 'cup' ? CLUBS.slice(0, 8) : CLUBS;
  for (const id of ['home-team', 'away-team'] as const) {
    const select = $(id), previous = Number(select.value);
    select.innerHTML = teamOptions.map(club => `<option value="${CLUBS.indexOf(club)}">${club.name}</option>`).join('');
    if (teamOptions.some(club => CLUBS.indexOf(club) === previous)) select.value = String(previous);
  }
  refreshTeams();
  $('format').value = String(config.size); $('difficulty').value = config.difficulty;
  document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(b => {
    const selected = b.dataset.mode === config.mode;
    b.classList.toggle('selected', selected); b.setAttribute('aria-pressed', String(selected));
  });
  const training = config.mode === 'training', isCup = config.mode === 'cup', isLeague = config.mode === 'league';
  show($('matchup'), !training); show($('format-row'), !training); show($('difficulty-row'), !training);
  show($('league-format-row'), isLeague && !league);
  show($('kit-row'), !training); show($('formation-row'), !training && config.size === 11);
  show($('opponent-profile-row'), !training);
  show($('tactics-row'), !training);
  show($('league-summary'), isLeague);
  $('away-kit').value = config.awayKit ? 'alternate' : 'home'; $('formation').value = config.formation;
  $('tactics').value = config.tactics;
  $('opponent-profile').value = config.opponentProfile;
  $('league-format').value = config.home >= 8 ? 'full' : leagueFormat;
  $('home-team').disabled = !!(isCup && cup) || !!(isLeague && league);
  $('away-team').disabled = isCup || isLeague;
  $('format').disabled = !!(isCup && cup);
  $('start-button').querySelector('span')!.textContent = training ? 'Training starten' : isCup ? (cup ? 'Pokal fortsetzen' : 'Pokal starten') : isLeague ? league?.finished && league.teamIds.length === 8 ? 'Mini-Liga abgeschlossen' : league?.finished ? 'Neue Saison starten' : league ? 'Spieltag spielen' : 'Liga starten' : 'Schnellspiel starten';
  ($('start-button') as HTMLButtonElement).disabled = !!(isLeague && league?.finished && league.teamIds.length === 8);
  const half = FORMATS[config.size].halfSeconds / 60;
  $('setup-note').innerHTML = `<span class="note-dot"></span> ${training ? 'Freies Training · Ohne Zeitlimit' : isCup ? `${cup ? roundName(cup.round) : 'Viertelfinale'} · 8 Vereine` : isLeague ? league ? league.finished ? `${league.teamIds.length === 8 ? 'Mini-Liga abgeschlossen' : 'Saison abgeschlossen'} · ${league.teamIds.length} Vereine` : `Saison ${league.season} · Spieltag ${league.round + 1} von ${league.rounds.length}` : leagueFormat === 'full' || config.home >= 8 ? 'Saison 2025/26 · 20 Vereine · Hin- und Rückrunde' : 'Mini-Liga · 8 Vereine · später auf 20 erweiterbar' : `2 × ${half} Minuten · Lokales Spiel`}`;
  $('league-progress').textContent = league ? `${league.season} · ${league.finished ? 'Saison abgeschlossen' : `Spieltag ${Math.min(league.round + 1, league.rounds.length)} von ${league.rounds.length}`} · ${league.teamIds.length} Vereine` : leagueFormat === 'full' || config.home >= 8 ? 'Saison 2025/26 · 20 Vereine' : 'Mini-Liga mit acht Vereinen';
  if (isCup && !cup) {
    $('away-team').value = String(config.away);
  }
  let reset = document.getElementById('reset-cup') as HTMLButtonElement | null;
  if (!reset) {
    reset = document.createElement('button'); reset.id = 'reset-cup'; reset.type = 'button'; reset.className = 'text-button cup-reset';
    reset.textContent = 'Neuen Pokal beginnen';
    reset.addEventListener('click', () => { cup = null; saveCup(null); updateSetup(); updatePreview(); });
    $('setup-note').after(reset);
  }
  show(reset, isCup && !!cup);
  let resetLeague = document.getElementById('reset-league') as HTMLButtonElement | null;
  if (!resetLeague) {
    resetLeague = document.createElement('button'); resetLeague.id = 'reset-league'; resetLeague.type = 'button'; resetLeague.className = 'text-button cup-reset';
    resetLeague.textContent = 'Neue Liga mit anderem Verein';
    resetLeague.addEventListener('click', () => { league = null; leagueFormat = 'mini'; saveLeague(null); updateSetup(); updatePreview(); });
    $('setup-note').after(resetLeague);
  }
  show(resetLeague, isLeague && !!league);
  let expandButton = document.getElementById('expand-league') as HTMLButtonElement | null;
  if (!expandButton) {
    expandButton = document.createElement('button'); expandButton.id = 'expand-league'; expandButton.type = 'button'; expandButton.className = 'secondary-button compact';
    expandButton.textContent = 'Mini-Liga auf 20 Vereine erweitern';
    expandButton.addEventListener('click', expandLeagueTo20);
    $('league-summary').after(expandButton);
  }
  show(expandButton, isLeague && !!league && league.finished && league.teamIds.length === 8);
  updatePreview();
}
document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(b => b.addEventListener('click', () => {
  config.mode = b.dataset.mode as SetupMode;
  if (config.mode === 'cup' && config.home >= 8 && !cup) config.home = 0;
  updateSetup();
}));
function chooseContrastingKit(): void {
  const rgb = (hex: string): number[] => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const a = rgb(CLUBS[config.home].color), b = rgb(CLUBS[config.away].color);
  config.awayKit = Math.hypot(...a.map((v, i) => v - b[i])) < 100;
}
$('home-team').addEventListener('change', e => { config.home = Number((e.currentTarget as HTMLSelectElement).value); if (config.home === config.away) config.away = (config.home + 1) % CLUBS.length; chooseContrastingKit(); updateSetup(); });
$('away-team').addEventListener('change', e => { config.away = Number((e.currentTarget as HTMLSelectElement).value); if (config.home === config.away) config.home = (config.away + 1) % CLUBS.length; chooseContrastingKit(); updateSetup(); });
$('format').addEventListener('change', e => { config.size = Number((e.currentTarget as HTMLSelectElement).value); updateSetup(); });
$('difficulty').addEventListener('change', e => { config.difficulty = (e.currentTarget as HTMLSelectElement).value as Difficulty; updateSetup(); });
$('away-kit').addEventListener('change', e => { config.awayKit = (e.currentTarget as HTMLSelectElement).value === 'alternate'; updateSetup(); });
$('formation').addEventListener('change', e => { config.formation = (e.currentTarget as HTMLSelectElement).value as Formation; updateSetup(); });
$('tactics').addEventListener('change', e => { config.tactics = (e.currentTarget as HTMLSelectElement).value as TacticStyle; updateSetup(); });
$('opponent-profile').addEventListener('change', e => { config.opponentProfile = (e.currentTarget as HTMLSelectElement).value as OpponentProfile; updateSetup(); });
$('league-format').addEventListener('change', e => { leagueFormat = (e.currentTarget as HTMLSelectElement).value === 'full' ? 'full' : 'mini'; updateSetup(); });

function renderControls() {
  const items: { keys: ActionName[]; label: string }[] = [
    { keys: ['up', 'left', 'down', 'right'], label: 'Bewegen' },
    { keys: ['sprint'], label: 'Sprint' }, { keys: ['pass'], label: 'Pass / Stellen' },
    { keys: ['shoot'], label: 'Schuss / Erobern' }, { keys: ['through'], label: 'Steilpass' },
    { keys: ['lob'], label: 'Flanke / Grätsche' }, { keys: ['switch'], label: 'Lauf / Wechseln' }
  ];
  $('controls-grid').innerHTML = items.map(i => `<div class="control-item"><span class="control-keys">${i.keys.map(k => `<kbd>${keyLabel(settings.keys[k])}</kbd>`).join('')}</span><span class="control-name">${i.label}</span></div>`).join('');
}
function renderKeyList() {
  $('key-list').innerHTML = (Object.entries(ACTION_NAMES) as [ActionName, string][]).map(([action, label]) => `<div class="key-row"><span>${label}</span><button type="button" data-key="${action}">${keyLabel(settings.keys[action])}</button></div>`).join('');
  $('key-list').querySelectorAll<HTMLButtonElement>('[data-key]').forEach(b => b.addEventListener('click', () => {
    controls.cancelCapture(); renderKeyList();
    const target = $('key-list').querySelector<HTMLButtonElement>(`[data-key="${b.dataset.key}"]`)!;
    target.textContent = 'Taste drücken …'; target.classList.add('capturing');
    controls.listenForKey(code => {
      if (code !== 'Escape' || b.dataset.key === 'pause') {
        const action = b.dataset.key as ActionName;
        const conflict = (Object.keys(settings.keys) as ActionName[]).find(k => k !== action && settings.keys[k] === code);
        if (!conflict) { settings.keys[action] = code; saveSettings(settings); renderControls(); }
      }
      renderKeyList();
    });
  }));
}
function syncSettingsUI() {
  $('opt-sound').checked = settings.sound; $('opt-effects').value = String(settings.effectsVolume);
  $('opt-crowd').value = String(settings.crowdVolume); $('opt-quality').value = settings.quality;
  $('opt-sprint').checked = settings.sprintToggle; $('opt-assist').checked = settings.passAssist;
  $('opt-shake').checked = settings.cameraShake;
  $('opt-touch').value = settings.touchMode;
  $('opt-camera-view').value = settings.cameraView;
  $('opt-touch-size').value = settings.touchButtonSize;
  $('opt-touch-hand').value = settings.touchHand;
  $('opt-replay').checked = settings.replayEnabled;
  $('sound-toggle').innerHTML = icon(settings.sound ? 'volume' : 'mute');
  $('sound-toggle').setAttribute('aria-label', settings.sound ? 'Ton ausschalten' : 'Ton einschalten');
}
function settingsChanged() {
  saveSettings(settings); syncSettingsUI(); stadium?.applySettings(settings);
  syncTouchLayout();
  audio.ambience(session && !game?.paused);
}
for (const [id, key] of [
  ['opt-sound', 'sound'], ['opt-sprint', 'sprintToggle'], ['opt-assist', 'passAssist'], ['opt-shake', 'cameraShake']
] as const) $(id).addEventListener('input', e => {
  settings[key] = (e.currentTarget as HTMLInputElement).checked;
  if (key === 'sound' && settings.sound) audio.unlock();
  settingsChanged();
});
for (const [id, key] of [['opt-effects', 'effectsVolume'], ['opt-crowd', 'crowdVolume']] as const) {
  $(id).addEventListener('input', e => { settings[key] = Number((e.currentTarget as HTMLInputElement).value); settingsChanged(); });
}
$('opt-quality').addEventListener('change', e => {
  settings.quality = (e.currentTarget as HTMLSelectElement).value as Quality; settingsChanged();
});
$('opt-touch').addEventListener('change', e => {
  settings.touchMode = (e.currentTarget as HTMLSelectElement).value as TouchMode; settingsChanged();
});
$('opt-camera-view').addEventListener('change', e => { settings.cameraView = (e.currentTarget as HTMLSelectElement).value as CameraView; settingsChanged(); });
$('opt-touch-size').addEventListener('change', e => { settings.touchButtonSize = (e.currentTarget as HTMLSelectElement).value as TouchButtonSize; settingsChanged(); });
$('opt-touch-hand').addEventListener('change', e => { settings.touchHand = (e.currentTarget as HTMLSelectElement).value as TouchHand; settingsChanged(); });
$('opt-replay').addEventListener('input', e => { settings.replayEnabled = (e.currentTarget as HTMLInputElement).checked; settingsChanged(); });
$('sound-toggle').addEventListener('click', () => { settings.sound = !settings.sound; if (settings.sound) audio.unlock(); settingsChanged(); });
$('reset-keys').addEventListener('click', () => { controls.cancelCapture(); settings.keys = { ...DEFAULT_KEYS }; saveSettings(settings); renderKeyList(); renderControls(); });
function openUtility(dialog: HTMLDialogElement): void {
  if (stateDialog.open) return;
  settingsPause = session && !game.paused && !['halftime', 'finished'].includes(game.phase);
  if (settingsPause) { game.pause(); controls.setEnabled(false); audio.ambience(false); }
  if (dialog === $('help-dialog')) renderKeyList(); else syncSettingsUI();
  dialog.showModal();
}
for (const id of ['nav-help', 'all-controls']) $(id).addEventListener('click', () => openUtility($('help-dialog')));
$('open-settings').addEventListener('click', () => openUtility($('settings-dialog')));
for (const dialog of [$('help-dialog'), $('settings-dialog')]) {
  dialog.querySelectorAll('.close-dialog').forEach(b => b.addEventListener('click', () => dialog.close()));
  dialog.addEventListener('close', () => {
    controls.cancelCapture();
    if (settingsPause && session && !['halftime', 'finished'].includes(game.phase)) resumeGame();
    settingsPause = false;
  });
}
function makeButton(label: string, fn: () => void, primary = false): HTMLButtonElement {
  const b = document.createElement('button'); b.type = 'button'; b.className = primary ? 'primary-button' : 'secondary-button';
  b.textContent = label; b.addEventListener('click', fn); return b;
}
function openState(kind: string, kicker: string, title: string, content: string, buttons: ButtonSpec[]): void {
  stateKind = kind; $('state-kicker').textContent = kicker; $('state-title').textContent = title;
  $('state-content').innerHTML = content; $('state-actions').replaceChildren(...buttons.map(b => makeButton(...b)));
  if (!stateDialog.open) stateDialog.showModal();
}
function closeState() { if (stateDialog.open) stateDialog.close(); stateKind = ''; }
function resumeGame() {
  closeState(); game.resume(); controls.setEnabled(true); accumulator = 0; lastTime = performance.now(); audio.ambience(true);
}
function pauseGame() {
  if (goalReplay) { stopGoalReplay(); return; }
  if (stress) { stopStress(false); return; }
  if (!session || stateDialog.open || ['halftime', 'finished'].includes(game.phase)) return;
  game.pause(); controls.setEnabled(false); audio.ambience(false);
  const buttons: ButtonSpec[] = [['Zur Auswahl', returnToMenu], ['Weiterspielen', resumeGame, true]];
  if (game.options.size === 11) buttons.unshift(['Auswechseln', showSubstitutions]);
  const tactics = game.mode === 'match' ? `<label class="select-row" for="pause-tactics">Spielweise <select id="pause-tactics"><option value="defensive">Defensiv</option><option value="balanced">Ausgeglichen</option><option value="attacking">Offensiv</option></select></label>` : '';
  openState('pause', 'SPIELPAUSE', 'Pause', '<p class="modal-intro">Die Partie ist angehalten.</p>' + tactics, buttons);
  const select = document.getElementById('pause-tactics') as HTMLSelectElement | null;
  if (select) {
    select.value = game.options.tactics;
    select.addEventListener('change', () => { config.tactics = select.value as TacticStyle; game.setTactics(config.tactics); });
  }
}
function showSubstitutions() {
  const players = game.active(0), pending = game.pendingSubstitutions[0];
  const remaining = 3 - game.substitutions[0] - pending.length;
  const content = `<p class="modal-intro">Noch ${remaining} Wechsel möglich. Vorgemerkte Wechsel erfolgen bei der nächsten Unterbrechung.</p><div class="key-list">${players.map(p => `<div class="key-row"><span>${p.shirtNumber} · ${game.clubs[0].squad[p.shirtNumber - 1]} · ${Math.round(p.stamina * 100)} %</span><button type="button" data-sub="${p.id}" ${remaining <= 0 && !pending.includes(p.id) ? 'disabled' : ''}>${pending.includes(p.id) ? 'Stornieren' : 'Vormerken'}</button></div>`).join('')}</div>`;
  openState('sub', 'MANNSCHAFT', 'Auswechslung', content, [['Zurück', () => { closeState(); if (game.phase === 'halftime') showHalf(); else pauseGame(); }]]);
  $('state-content').querySelectorAll<HTMLButtonElement>('[data-sub]').forEach(b => b.addEventListener('click', () => {
    const id = Number(b.dataset.sub);
    if (pending.includes(id)) game.cancelSubstitution(id); else game.requestSubstitution(id);
    showSubstitutions();
  }));
}
stateDialog.addEventListener('cancel', e => {
  e.preventDefault();
  if (stateKind === 'pause') resumeGame();
  else if (stateKind === 'sub') { closeState(); if (game.phase === 'halftime') showHalf(); else pauseGame(); }
  else if (stateKind === 'league') closeLeagueTable();
});
function startGame() {
  audio.unlock();
  if (config.mode === 'cup') {
    if (!cup) cup = createCup(config.home, config.size);
    config.away = cupOpponent(); saveCup(cup);
  }
  if (config.mode === 'league') {
    if (!league || league.finished) {
      const startFullSeason = league?.teamIds.length === 20 || leagueFormat === 'full' || config.home >= 8;
      const teamIds = startFullSeason ? CLUBS.map(club => club.id) : CLUBS.slice(0, 8).map(club => club.id);
      league = createLeague(CLUBS[config.home]!.id, teamIds, config.size);
    }
    const fixture = leagueFixture();
    const opponent = fixture?.teams.find(team => team !== league!.userTeam);
    if (!fixture || !opponent) { updateSetup(); return; }
    config.home = clubIndex(league.userTeam);
    config.away = clubIndex(opponent);
    config.size = league.size;
    saveLeague(league);
  }
  game = new Match({ ...config, size: config.mode === 'training' ? 3 : config.size, mode: config.mode === 'training' ? 'training' : 'match', passAssist: settings.passAssist, replayEnabled: settings.replayEnabled });
  session = true; stateHandled = false; shootout = null; accumulator = 0; lastTime = performance.now();
  goalReplay = null; show($('goal-replay'), false);
  stadium?.clearActors(); controls.setEnabled(true);
  show($('setup-panel'), false); show($('match-panel'), true);
  show($('scene-caption'), false); show($('scene-chip'), false); show($('pause-button'));
  show($('scoreboard'), config.mode !== 'training');
  show($('radar'), config.mode !== 'training' && config.size >= 7);
  $('scene-tag').innerHTML = '<span class="tag-dot"></span> ' + (config.mode === 'training' ? 'TRAINING' : 'SPIEL LÄUFT');
  $('score-home').textContent = game.clubs[0].short; $('score-away').textContent = game.clubs[1].short;
  updateGamePanel(); audio.ambience(config.mode !== 'training');
  if (!document.body.classList.contains('touch-playing')) $('stadium-frame').scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function returnToMenu() {
  goalReplay = null; replayGamepadPressed = false; show($('goal-replay'), false);
  closeState(); show($('player-name'), false); session = false; controls.setEnabled(false); audio.ambience(false);
  show($('setup-panel')); show($('match-panel'), false); show($('scene-caption')); show($('scene-chip'));
  show($('pause-button'), false); show($('scoreboard'), false); show($('scene-message'), false); show($('charge-indicator'), false); show($('radar'), false);
  $('scene-tag').innerHTML = '<span class="tag-dot"></span> STADIONANSICHT'; updateSetup();
}
function startStress(size: number): void {
  if (session || ![3, 7, 11].includes(size)) return;
  stress = { previous: performance.now(), elapsedMs: 0, setup: { ...config }, size };
  config.mode = 'match'; config.size = size;
  diagnostics.beginStress(size); startGame(); controls.setEnabled(false); audio.ambience(false);
}
function stopStress(completed: boolean, reason?: string): void {
  if (!stress) return;
  const setup = stress.setup; stress = null;
  Object.assign(config, setup); diagnostics.endStress(completed, reason); returnToMenu();
}
function timeString() {
  const half = game?.field.halfSeconds || 120;
  const seconds = Math.floor((game?.clock || 0) + (game?.half === 2 ? half : 0));
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}
function updateGamePanel() {
  if (!game) return;
  $('score-value').textContent = game.score.join(' : '); $('score-clock').textContent = timeString();
  $('live-title').textContent = config.mode === 'training' ? 'Training' : config.mode === 'cup' ? roundName(cup?.round ?? 0) : config.mode === 'league' ? `Spieltag ${(league?.round ?? 0) + 1}` : 'Spielverlauf';
  $('live-status').textContent = config.mode === 'training' ? 'Freies Training' : `${game.half}. Halbzeit`;
  $('live-score').textContent = config.mode === 'training' ? '—' : game.score.join(' : ');
  $('live-teams').textContent = config.mode === 'training' ? game.clubs[0].name : `${game.clubs[0].name} · ${game.clubs[1].name}`;
  const total = game.stats[0].possession + game.stats[1].possession;
  $('live-possession').textContent = total ? `${Math.round(game.stats[0].possession / total * 100)} %` : '—';
  const player = game.player(game.controlled);
  $('player-name').textContent = player ? `${player.shirtNumber} · ${game.clubs[0].squad[player.shirtNumber - 1]}` : '';
  show($('player-name'), !!player && !stress);
  $('live-shots').textContent = String(game.stats[0].shots);
  $('live-passes').textContent = `${game.stats[0].completed} / ${game.stats[0].passes}`;
  $('switch-hint').textContent = keyLabel(settings.keys.switch);
  show($('training-reset'), config.mode === 'training');
  if (config.size >= 7 && config.mode !== 'training') drawRadar();
}
function drawRadar(): void {
  const canvas = $('radar'), ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width, h = canvas.height, pad = 13;
  const sx = (x: number): number => pad + (x / game.field.length + 0.5) * (w - pad * 2);
  const sz = (z: number): number => pad + (z / game.field.width + 0.5) * (h - pad * 2);
  ctx.clearRect(0, 0, w, h); ctx.fillStyle = '#172d29'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#a1beb4'; ctx.lineWidth = 2; ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
  ctx.beginPath(); ctx.moveTo(w / 2, pad); ctx.lineTo(w / 2, h - pad); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(w / 2, h / 2, 20, 20, 0, 0, Math.PI * 2); ctx.stroke();
  for (const p of game.active()) {
    ctx.beginPath(); ctx.arc(sx(p.x), sz(p.z), p.id === game.controlled ? 6 : 4, 0, Math.PI * 2);
    ctx.fillStyle = p.team === 0 ? '#64dbca' : '#f47d6d'; ctx.fill();
    if (p.id === game.controlled) { ctx.strokeStyle = '#dcff60'; ctx.lineWidth = 2; ctx.stroke(); }
  }
  ctx.beginPath(); ctx.arc(sx(game.ball.x), sz(game.ball.z), 4, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
}
function showMessage(text: string, seconds = 1.4): void {
  $('scene-message').textContent = text; show($('scene-message')); messageUntil = performance.now() + seconds * 1000;
}
function stopGoalReplay(): void {
  if (!goalReplay) return;
  goalReplay = null; replayGamepadPressed = false; show($('goal-replay'), false);
  if (session) {
    game.resume(); controls.setEnabled(!stress && !['halftime', 'finished'].includes(game.phase));
    accumulator = 0; lastTime = performance.now();
  }
}
function startGoalReplay(team: number): void {
  if (!settings.replayEnabled || !session) return;
  const data = game.createGoalReplay(team);
  if (!data.frames.length) return;
  goalReplay = { data, startedAt: performance.now() };
  game.pause(); controls.setEnabled(false); $('replay-scorer').textContent = data.scorer + ' · ' + data.minute + '. Minute';
  show($('goal-replay')); replayGamepadPressed = false;
}
document.addEventListener('keydown', event => {
  if (!goalReplay || !isReplaySkipKey(event.code)) return;
  event.preventDefault(); stopGoalReplay();
}, { capture: true });
bindReplaySkipButton($('replay-skip') as HTMLButtonElement, stopGoalReplay);
function handleEvents() {
  for (const e of game.drainEvents()) {
    audio.play(e.type, e.strength ? Math.min(1, e.strength / 15) : 1);
    if (e.type === 'goal') {
      showMessage('Tor! · ' + game.clubs[e.team ?? 0].name);
      startGoalReplay(e.team ?? 0);
    }
    if (config.mode !== 'training' && ['goal', 'save', 'post', 'shoot'].includes(e.type)) {
      crowdUntil = performance.now() + (e.type === 'goal' ? 3500 : 1600); audio.ambience(true, true);
    }
    if (e.type === 'kickoff') audio.ambience(config.mode !== 'training');
    if (e.type === 'restart') {
      const labels: Record<string, string> = { kickIn: 'Einkick', throwIn: 'Einwurf', corner: 'Ecke', goalKick: 'Abstoß', freeKick: 'Freistoß', penalty: 'Strafstoß' };
      showMessage(labels[e.restart ?? ''] || 'Spielfortsetzung', 0.8);
    }
    if (e.type === 'offside') showMessage('Abseits', 1);
    if (e.type === 'foul') showMessage('Foul', 1);
    if (e.type === 'red') showMessage('Rote Karte', 1.2);
    if (e.type === 'halftime') showHalf();
    if (e.type === 'finished') showResult();
    if (['shoot', 'tackle', 'post', 'save'].includes(e.type) && settings.cameraShake) stadium?.shake();
  }
}
function showHalf() {
  controls.setEnabled(false); audio.ambience(false);
  const buttons: ButtonSpec[] = [['Zur Auswahl', returnToMenu], ['Zweite Halbzeit', () => { closeState(); game.nextHalf(); controls.setEnabled(true); audio.ambience(true); accumulator = 0; }, true]];
  if (game.options.size === 11) buttons.unshift(['Auswechseln', showSubstitutions]);
  openState('half', 'SPIELPAUSE', 'Halbzeit', `<p class="modal-intro">${game.clubs[0].name} ${game.score.join(' : ')} ${game.clubs[1].name}</p>`,
    buttons);
}
function resultContent() {
  const [a, b] = game.stats, total = a.possession + b.possession;
  const poss = total ? Math.round(a.possession / total * 100) : 50;
  const rows = [['Schüsse', a.shots, b.shots], ['Pässe', `${a.completed}/${a.passes}`, `${b.completed}/${b.passes}`], ['Ballbesitz', `${poss} %`, `${100 - poss} %`]];
  return `<table class="result-table"><thead><tr><th>${game.clubs[0].name}</th><th>${game.score.join(' : ')}</th><th>${game.clubs[1].name}</th></tr></thead><tbody>${rows.map(([label, x, y]) => `<tr><td>${x}</td><td>${label}</td><td>${y}</td></tr>`).join('')}</tbody></table>`;
}
function showResult() {
  controls.setEnabled(false); audio.ambience(false);
  if (config.mode === 'cup' && game.score[0] === game.score[1]) { shootout = new Shootout(Math.floor(game.elapsed * 100)); showShootout(); return; }
  finishResult(false);
}
function finishResult(shootoutWin: boolean): void {
  if (config.mode === 'cup' && cup && !stateHandled) {
    finishCupFixture(cup, game.score[0], game.score[1], shootoutWin); stateHandled = true;
    if (cup.finished) saveCup(null); else saveCup(cup);
  }
  if (config.mode === 'league' && league && !stateHandled) {
    const fixture = leagueFixture(), userTeam = league.userTeam;
    if (fixture) {
      const score: [number, number] = fixture.teams[0] === userTeam
        ? [game.score[0], game.score[1]] : [game.score[1], game.score[0]];
      finishLeagueRound(league, score);
      saveLeague(league);
    }
    stateHandled = true;
  }
  const cupText = config.mode !== 'cup' || !cup ? '' : cup.finished ? (cup.champion !== null ? 'Pokalsieg!' : 'Aus dem Pokal ausgeschieden.') : 'Die nächste Runde wartet.';
  const leagueText = config.mode !== 'league' || !league ? '' : league.finished ? league.teamIds.length === 8 ? 'Mini-Liga abgeschlossen' : 'Saison abgeschlossen' : `Spieltag ${league.round} abgeschlossen`;
  const extra = shootout ? `<p class="modal-intro">Elfmeterschießen ${shootout.score.join(' : ')}</p>` : '';
  const leagueButtons: ButtonSpec[] = [['Tabelle', showLeagueTable], ['Zur Auswahl', returnToMenu]];
  if (league?.finished && league.teamIds.length === 8) leagueButtons.push(['Liga auf 20 erweitern', expandLeagueTo20, true]);
  else if (league && !league.finished) leagueButtons.push(['Nächster Spieltag', () => { closeState(); startGame(); }, true]);
  const buttons: ButtonSpec[] = config.mode === 'cup' ? [['Zur Auswahl', () => { if (cup?.finished) cup = null; returnToMenu(); }]] :
    config.mode === 'league' ? leagueButtons :
      [['Zur Auswahl', returnToMenu], ['Revanche', () => { closeState(); startGame(); }, true]];
  if (config.mode === 'cup' && cup && !cup.finished) buttons.push(['Nächste Runde', () => { closeState(); startGame(); }, true]);
  openState('result', 'ABPFIFF', cupText || leagueText || 'Spielergebnis', resultContent() + extra, buttons);
}
function expandLeagueTo20(): void {
  if (!league || !league.finished || league.teamIds.length !== 8) return;
  league = expandLeague(league, CLUBS);
  saveLeague(league); returnToMenu();
}
function showLeagueTable(): void {
  if (!league) return;
  const clubs = new Map(CLUBS.map(club => [club.id, club]));
  const rows = leagueTable(league).map((standing, index) => {
    const club = clubs.get(standing.teamId);
    return `<tr><td>${index + 1}</td><td>${club?.name ?? standing.teamId}</td><td>${standing.played}</td><td>${standing.wins}</td><td>${standing.draws}</td><td>${standing.losses}</td><td>${standing.goalDifference > 0 ? '+' : ''}${standing.goalDifference}</td><td><strong>${standing.points}</strong></td></tr>`;
  }).join('');
  openState('league', `LIGA ${league.season}`, 'Tabelle', `<div class="league-table-scroll"><table class="league-table"><thead><tr><th>#</th><th>Verein</th><th>Sp</th><th>S</th><th>U</th><th>N</th><th>TD</th><th>P</th></tr></thead><tbody>${rows}</tbody></table></div><p class="modal-hint">Sortiert nach Punkten, Tordifferenz und erzielten Toren.</p>`, [['Schließen', closeLeagueTable, true]]);
}
function closeLeagueTable(): void {
  const returnToResult = session && game?.phase === 'finished';
  closeState();
  if (returnToResult) showResult();
}
$('league-table-button').addEventListener('click', showLeagueTable);
function showShootout() {
  const shot = shootout;
  if (!shot) return;
  const dirs = ['Links', 'Mitte', 'Rechts'];
  const content = `<p class="modal-intro">Wähle die Schussrichtung für den nächsten Elfmeter.</p><p class="shootout-score">${shot.score.join(' : ')} · Runde ${shot.round + 1}</p>`;
  openState('shootout', 'POKAL', 'Elfmeterschießen', content, dirs.map((d, i) => [d, () => {
    const kick = shot.kick(i);
    if (shot.done) finishResult(shot.won);
    else if (kick) { showShootout(); $('state-content').insertAdjacentHTML('beforeend', `<p class="modal-hint">Dein Schuss: ${kick.scored ? 'Tor' : 'Gehalten'} · Gegner: ${kick.opponentShot ? 'Tor' : 'Vorbei'}</p>`); }
  }, i === 1]));
}
$('start-button').addEventListener('click', startGame);
$('pause-button').addEventListener('click', pauseGame);
$('fullscreen-button').addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await $('stadium-frame').requestFullscreen();
  } catch {
    showMessage('Vollbild ist in diesem Browser nicht verfügbar.', 2);
  }
});
document.addEventListener('fullscreenchange', () => {
  const active = document.fullscreenElement === $('stadium-frame');
  $('fullscreen-button').innerHTML = icon(active ? 'minimize' : 'fullscreen');
  $('fullscreen-button').setAttribute('aria-label', active ? 'Vollbild schließen' : 'Vollbild öffnen');
});
$('nav-home').addEventListener('click', () => { if (session) pauseGame(); else window.scrollTo({ top: 0, behavior: 'smooth' }); });
window.addEventListener('blur', () => {
  if (stress && diagnostics.automated && !document.hidden) return;
  if (stress) { stopStress(false, 'Fensterfokus verloren'); return; }
  if (session && !stateDialog.open && !$('help-dialog').open && !$('settings-dialog').open) pauseGame();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && stress) { stopStress(false, 'Tab ausgeblendet'); return; }
  if (document.hidden && session) pauseGame();
});

const panel = document.createElement('aside'); panel.id = 'match-panel'; panel.className = 'setup-panel hidden';
panel.setAttribute('aria-label', 'Spielverlauf');
panel.innerHTML = `
  <div class="panel-heading"><div><div class="section-kicker" id="live-status">1. Halbzeit</div><h2 id="live-title">Spielverlauf</h2></div><svg class="panel-icon"><use href="#i-pitch"/></svg></div>
  <div class="setup-body live-body">
    <div class="live-result"><span id="live-teams"></span><strong id="live-score">0 : 0</strong></div>
    <div class="select-row"><label>Ballbesitz</label><strong id="live-possession">—</strong></div>
    <div class="select-row"><label>Schüsse</label><strong id="live-shots">0</strong></div>
    <div class="select-row"><label>Erfolgreiche Pässe</label><strong id="live-passes">0 / 0</strong></div>
    <p class="live-hint">Der Spielerwechsel erfolgt automatisch. <kbd id="switch-hint">Q</kbd> wechselt manuell oder startet bei Ballbesitz einen Lauf.</p>
    <button type="button" id="training-reset" class="secondary-button hidden">Ball zurücksetzen</button>
    <button type="button" id="panel-pause" class="primary-button">Spiel pausieren</button>
  </div>`;
$('setup-panel').after(panel);
$('panel-pause').addEventListener('click', pauseGame);
$('training-reset').addEventListener('click', () => { if (game?.mode === 'training') { game.resetTraining(); showMessage('Training zurückgesetzt', 0.7); } });
controls = new Controls(settings, pauseGame);
touchControls = new TouchControls($('touch-controls'), controls);
controls.onClear = () => touchControls?.reset();
controls.onEnabledChange = syncTouchLayout;
function syncTouchLayout(): void {
  const coarse = coarsePointer.matches || anyCoarsePointer.matches;
  const enabled = useTouchControls(settings.touchMode, coarse, navigator.maxTouchPoints || 0, window.innerWidth);
  document.body.classList.toggle('touch-mode', enabled);
  document.body.classList.toggle('touch-size-large', settings.touchButtonSize === 'large');
  document.body.classList.toggle('touch-mirrored', settings.touchHand === 'left');
  const active = session && !stress && enabled;
  document.body.classList.toggle('touch-playing', active);
  show($('touch-controls'), active && controls.enabled);
  show($('touch-settings'), active);
  show($('scene-reset'), active && game?.mode === 'training');
  if (!active || !controls.enabled) touchControls?.reset();
}
window.addEventListener('resize', syncTouchLayout);
coarsePointer.addEventListener('change', syncTouchLayout);
anyCoarsePointer.addEventListener('change', syncTouchLayout);
$('touch-settings').addEventListener('click', () => openUtility($('settings-dialog')));
$('scene-reset').addEventListener('click', () => $('training-reset').click());
try { stadium = new Stadium($('viewport'), settings); stadium.applySettings(settings); }
catch (error) {
  console.error(error); show($('webgl-error')); $('start-button').disabled = true;
}
renderControls(); syncSettingsUI(); syncTouchLayout(); updateSetup();

function frame(now: number): void {
  if (goalReplay) {
    const pressed = Array.from(navigator.getGamepads?.() || []).some(pad => pad?.buttons.some(button => button.pressed));
    if (replayGamepadSkip(pressed, replayGamepadPressed)) stopGoalReplay();
    replayGamepadPressed = pressed;
  } else replayGamepadPressed = false;
  if (stress) {
    if (document.hidden) stopStress(false, 'Tab ausgeblendet');
    else {
      stress.elapsedMs += Math.max(0, now - stress.previous); stress.previous = now;
      diagnostics.progress(stress.elapsedMs);
      if (stress.elapsedMs >= 1200000) stopStress(true);
    }
  }
  if (crowdUntil && now >= crowdUntil) { crowdUntil = 0; audio.ambience(session && !game.paused && game.mode !== 'training' && !stateDialog.open); }
  diagnostics.frame(now, session && !game.paused && !['halftime', 'finished'].includes(game.phase)
    ? { mode: game.mode, size: game.field.count, quality: settings.quality, phase: game.phase, scenario: stress ? 'dauerlast' : 'spiel' } : null);
  if (!lastTime) lastTime = now;
  const dt = Math.min(0.25, Math.max(0, (now - lastTime) / 1000)); lastTime = now;
  let replayFrame: ReplayFrame | undefined;
  if (goalReplay) {
    const progress = (now - goalReplay.startedAt) / 6000;
    if (progress >= 1) stopGoalReplay();
    else {
      const index = Math.min(goalReplay.data.frames.length - 1, Math.floor(progress * goalReplay.data.frames.length));
      replayFrame = goalReplay.data.frames[index];
    }
  }
  if (session && game && !game.paused && !['halftime', 'finished'].includes(game.phase)) {
    accumulator += dt;
    while (accumulator >= STEP) {
      if (stress) {
        game.controlled = -1; game.step({}, STEP); game.drainEvents(); accumulator -= STEP;
        if (game.phase === 'halftime') game.nextHalf();
        else if (game.phase === 'finished') {
          game = new Match({ ...config, mode: 'match', passAssist: settings.passAssist }); stadium?.clearActors();
        }
      } else {
        const input = controls.sample(); lastInput = input; game.step(input, STEP); accumulator -= STEP; handleEvents();
      }
      if (game.paused || ['halftime', 'finished'].includes(game.phase)) { accumulator = 0; break; }
    }
  }
  if (session && now - lastPanel > 200) { updateGamePanel(); lastPanel = now; }
  const charge = session && controls.charge;
  const taking = session && !game.paused && game.heldRestart && game.ball.owner === game.controlled;
  show($('set-piece-hint'), !!taking);
  if (taking) {
    const names: Record<string, string> = { kickIn: 'Einkick', throwIn: 'Einwurf', corner: 'Ecke', goalKick: 'Abstoß', freeKick: 'Freistoß', penalty: 'Strafstoß' };
    const touchActive = useTouchControls(settings.touchMode, coarsePointer.matches || anyCoarsePointer.matches, navigator.maxTouchPoints || 0, window.innerWidth);
    const commands = touchActive
      ? game.heldRestart === 'penalty' ? 'Touch: Schuss' : game.heldRestart === 'throwIn' ? 'Touch: Pass' : 'Touch: Schuss oder Pass'
      : `${keyLabel(settings.keys.shoot)} Schuss${game.heldRestart === 'penalty' ? '' : ` · ${keyLabel(settings.keys.pass)} Pass`}`;
    $('set-piece-hint').textContent = `${names[game.heldRestart!]} · ${commands}`;
  }
  if (session) touchControls?.showContext(game.player(game.ball.owner)?.id === game.controlled, taking ? game.heldRestart : null);
  show($('charge-indicator'), !!charge);
  if (charge) {
    $('charge-label').textContent = charge.action === 'shoot' ? 'Schuss' : charge.action === 'through' ? 'Steilpass' : charge.action === 'lob' ? 'Flanke' : 'Pass';
    const aim = chargeDetails(lastInput.moveX ?? 0, lastInput.moveZ ?? 0, charge.value);
    $('charge-aim').textContent = `${aim.direction} · ${aim.power} %`;
    $('charge-fill').style.width = `${charge.value * 100}%`;
  }
  if (messageUntil && now > messageUntil) { show($('scene-message'), false); messageUntil = 0; }
  if (stadium && (session || now - lastDraw > 32)) {
    const displayed = session ? game : preview;
    if (displayed) stadium.sync(displayed, Math.min(0.1, (now - (lastDraw || now)) / 1000), !session,
      session && !game.paused && game.phase === 'playing' ? Math.min(1, accumulator / STEP) : 1, replayFrame);
    lastDraw = now;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
