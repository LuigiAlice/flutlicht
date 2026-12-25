import test from 'node:test';
import assert from 'node:assert/strict';
import { createCup, cupFixture, finishCupFixture, Shootout, loadCup, saveCup } from '../src/cup.js';
import { CLUBS, readSettings, saveSettings, DEFAULT_KEYS, DEFAULT_SETTINGS } from '../src/data.js';

class MemoryStorage implements Storage {
  private values = new Map<string, string>();
  get length(): number { return this.values.size; }
  clear(): void { this.values.clear(); }
  getItem(key: string): string | null { return this.values.get(key) ?? null; }
  key(index: number): string | null { return [...this.values.keys()][index] ?? null; }
  removeItem(key: string): void { this.values.delete(key); }
  setItem(key: string, value: string): void { this.values.set(key, value); }
}

test('Pokal führt acht Vereine durch drei Runden', () => {
  const cup = createCup(3, 5);
  assert.equal(cup.rounds[0].length, 4);
  assert.ok(cupFixture(cup)?.teams.includes(3));
  finishCupFixture(cup, 2, 0);
  assert.equal(cup.round, 1);
  assert.equal(cup.rounds[1].length, 2);
  finishCupFixture(cup, 1, 1, true);
  assert.equal(cup.rounds[2].length, 1);
  finishCupFixture(cup, 3, 1);
  assert.equal(cup.finished, true);
  assert.equal(cup.champion, 3);
});

test('Niederlage beendet den Pokal', () => {
  const cup = createCup(0);
  finishCupFixture(cup, 0, 2);
  assert.equal(cup.finished, true); assert.equal(cup.champion, null);
});

test('Pokal und Einstellungen überstehen lokalen Speicher', () => {
  const storage = new MemoryStorage(), cup = createCup(2);
  saveCup(cup, storage); assert.deepEqual(loadCup(storage), cup);
  saveCup(null, storage); assert.equal(loadCup(storage), null);
  const settings = { ...DEFAULT_SETTINGS, sound: false, keys: { ...DEFAULT_SETTINGS.keys, shoot: 'KeyF' } };
  saveSettings(settings, storage); assert.deepEqual(readSettings(storage), settings);
});

test('Touch-Vorgaben und Grafikqualität bleiben bei gespeicherten Einstellungen erhalten', () => {
  const storage = new MemoryStorage();
  assert.equal(readSettings(storage, 'medium').quality, 'medium');
  assert.equal(readSettings(storage, 'medium').touchMode, 'auto');
  storage.setItem('flutlicht.settings', JSON.stringify({ quality: 'high', touchMode: 'off' }));
  assert.equal(readSettings(storage, 'medium').quality, 'high');
  assert.equal(readSettings(storage, 'medium').touchMode, 'off');
  storage.setItem('flutlicht.settings', JSON.stringify({ touchMode: 'invalid' }));
  assert.equal(readSettings(storage).touchMode, 'auto');
  storage.setItem('flutlicht.settings', JSON.stringify({ cameraView: 'wide', touchButtonSize: 'large', touchHand: 'left' }));
  assert.equal(readSettings(storage).cameraView, 'wide');
  assert.equal(readSettings(storage).touchButtonSize, 'large');
  assert.equal(readSettings(storage).touchHand, 'left');
  storage.setItem('flutlicht.settings', JSON.stringify({ cameraView: 'invalid', touchButtonSize: 'tiny', touchHand: 'middle' }));
  assert.equal(readSettings(storage).cameraView, 'standard');
  assert.equal(readSettings(storage).touchButtonSize, 'standard');
  assert.equal(readSettings(storage).touchHand, 'right');
  storage.setItem('flutlicht.settings', JSON.stringify({ replayEnabled: false }));
  assert.equal(readSettings(storage).replayEnabled, false);
});

test('Klassische Tastaturbelegung ersetzt nur unveränderte alte Vorgaben', () => {
  const storage = new MemoryStorage();
  const legacy = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', sprint: 'ShiftLeft', pass: 'KeyJ', shoot: 'KeyK', through: 'KeyL', switch: 'KeyQ', pause: 'Escape' };
  assert.deepEqual(DEFAULT_KEYS, { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', sprint: 'KeyE', pass: 'KeyS', shoot: 'KeyD', through: 'KeyW', lob: 'KeyA', switch: 'KeyQ', pause: 'Escape' });
  storage.setItem('flutlicht.settings', JSON.stringify({ keys: legacy, sound: false }));
  assert.deepEqual(readSettings(storage).keys, DEFAULT_KEYS);
  assert.equal(readSettings(storage).sound, false);
  storage.setItem('flutlicht.settings', JSON.stringify({ keys: { ...legacy, shoot: 'KeyF' } }));
  const custom = readSettings(storage).keys;
  assert.equal(custom.shoot, 'KeyF'); assert.equal(custom.up, 'KeyW');
  assert.equal(new Set(Object.values(custom)).size, Object.keys(custom).length);
});

test('Elfmeterschießen endet und akzeptiert keine weiteren Schüsse', () => {
  const shootout = new Shootout(17);
  for (let i = 0; i < 100 && !shootout.done; i++) assert.ok(shootout.kick(i % 3));
  assert.equal(shootout.done, true);
  assert.notEqual(shootout.score[0], shootout.score[1]);
  assert.equal(shootout.kick(0), null);
});

test('Jeder Verein kann den Pokal nach jeder Runde speichern und gewinnen', () => {
  for (let club = 0; club < 8; club++) {
    const storage = new MemoryStorage();
    let cup = createCup(club, 7);
    for (let round = 0; round < 3; round++) {
      assert.equal(cup.round, round);
      assert.ok(cupFixture(cup)?.teams.includes(club));
      assert.equal(cup.rounds[round].length, 4 / 2 ** round);
      if (round === 1) finishCupFixture(cup, 1, 1, true);
      else finishCupFixture(cup, 2, 0);
      saveCup(cup, storage);
      if (round < 2) {
        const restored = loadCup(storage);
        assert.ok(restored);
        cup = restored;
      }
    }
    assert.equal(cup.finished, true);
    assert.equal(cup.champion, club);
    assert.equal(loadCup(storage), null);
  }
});

test('Alle 20 LaLiga-Vereine haben eigene Kürzel, Stadien und vollständige Kader', () => {
  assert.equal(CLUBS.length, 20);
  for (const key of ['id', 'short', 'name', 'stadium'] as const) {
    assert.equal(new Set(CLUBS.map(club => club[key])).size, 20);
  }
  for (const club of CLUBS) {
    assert.equal(club.squad.length, 14);
    assert.equal(new Set(club.squad).size, 14);
  }
});
