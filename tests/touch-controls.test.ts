import test from 'node:test';
import assert from 'node:assert/strict';
import { Controls } from '../src/controls.js';
import { DEFAULT_SETTINGS } from '../src/data.js';
import { stickVector, touchActionLabels, useTouchControls } from '../src/touch-controls.js';

function makeControls() {
  Object.defineProperty(globalThis, 'window', { value: new EventTarget(), configurable: true });
  Object.defineProperty(globalThis, 'document', { value: new EventTarget(), configurable: true });
  const controls = new Controls({ ...DEFAULT_SETTINGS, keys: { ...DEFAULT_SETTINGS.keys } }, () => {});
  controls.setEnabled(true);
  return controls;
}

test('Touch-Erkennung respektiert die manuelle Einstellung', () => {
  assert.equal(useTouchControls('auto', true, 0, 1440), true);
  assert.equal(useTouchControls('auto', false, 5, 800), true);
  assert.equal(useTouchControls('auto', false, 0, 800), false);
  assert.equal(useTouchControls('on', false, 0, 1440), true);
  assert.equal(useTouchControls('off', true, 5, 800), false);
});

test('Touch-Beschriftung folgt Ballbesitz und Standards', () => {
  assert.deepEqual(touchActionLabels(true), { pass: 'Pass', shoot: 'Schuss', through: 'Steil', lob: 'Flanke' });
  assert.deepEqual(touchActionLabels(false), { pass: 'Stellen', shoot: 'Erobern', through: 'Torwart', lob: 'Grätsche' });
  assert.deepEqual(touchActionLabels(true, 'penalty'), { pass: '—', shoot: 'Schuss', through: '—', lob: '—' });
  assert.deepEqual(touchActionLabels(true, 'throwIn'), { pass: 'Pass', shoot: '—', through: '—', lob: '—' });
});

test('Stick ignoriert kleine Bewegungen und begrenzt diagonale Eingaben', () => {
  assert.deepEqual(stickVector(2, 1, 40), { x: 0, z: 0 });
  assert.deepEqual(stickVector(10, 0, 0), { x: 0, z: 0 });
  const diagonal = stickVector(80, -80, 40);
  assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.z) - 1) < 1e-9);
  assert.ok(diagonal.x > 0 && diagonal.z < 0);
  const partial = stickVector(20, 0, 40);
  assert.ok(partial.x > 0 && partial.x < 1);
});

test('Touch liefert Bewegung, Sprint und gehaltene Aktionen gleichzeitig', () => {
  const controls = makeControls();
  controls.setTouchMove(0.6, -0.8);
  controls.setTouchAction('sprint', true); controls.setTouchAction('shoot', true);
  const input = controls.sample();
  assert.equal(input.moveX, 0.6); assert.equal(input.moveZ, -0.8); assert.equal(input.sprint, true);
  assert.equal(controls.charge?.action, 'shoot');
  controls.setTouchAction('shoot', false);
  assert.equal(controls.sample().actions?.[0].type, 'shoot');
  controls.setTouchAction('sprint', false);
  assert.equal(controls.sample().sprint, true);
  controls.setTouchAction('sprint', true); controls.setTouchAction('sprint', false);
  assert.equal(controls.sample().sprint, false);
});

test('Abgebrochene Berührungen lösen keinen Schuss aus und Pause setzt Eingaben zurück', () => {
  const controls = makeControls();
  controls.setTouchAction('shoot', true); controls.setTouchAction('shoot', false, true);
  assert.deepEqual(controls.sample().actions, []);
  controls.setTouchMove(1, 0); controls.setTouchAction('pass', true);
  controls.setEnabled(false); controls.setEnabled(true);
  assert.deepEqual(controls.sample(), { moveX: 0, moveZ: 0, sprint: false, contain: false, actions: [] });
});

test('Tastatur und Touch können dieselbe Aktion halten, Doppelpass bleibt möglich', () => {
  const controls = makeControls();
  controls.press('shoot', 'key:KeyD'); controls.setTouchAction('shoot', true);
  controls.release('shoot', 'key:KeyD');
  assert.deepEqual(controls.sample().actions, []);
  controls.setTouchAction('shoot', false);
  assert.equal(controls.sample().actions?.[0].type, 'shoot');
  controls.setTouchAction('switch', true); controls.setTouchAction('pass', true);
  controls.setTouchAction('pass', false); controls.setTouchAction('switch', false);
  const actions = controls.sample().actions!;
  assert.equal(actions[0].type, 'switch'); assert.equal(actions[1].oneTwo, true);
});
