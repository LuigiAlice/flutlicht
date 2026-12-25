import test from 'node:test';
import assert from 'node:assert/strict';
import { CLUBS } from '../src/data.js';
import { createLeague, expandLeague, finishLeagueRound, leagueTable, loadLeague, prepareLeagueFixture, saveLeague } from '../src/league.js';
import type { League } from '../src/contracts.js';

class MemoryStorage implements Storage {
  private values = new Map<string, string>();
  get length(): number { return this.values.size; }
  clear(): void { this.values.clear(); }
  getItem(key: string): string | null { return this.values.get(key) ?? null; }
  key(index: number): string | null { return [...this.values.keys()][index] ?? null; }
  removeItem(key: string): void { this.values.delete(key); }
  setItem(key: string, value: string): void { this.values.set(key, value); }
}

function fixtureKey(fixture: { teams: [string, string] }): string { return [...fixture.teams].sort().join('/'); }

test('Acht- und 20-Team-Spielpläne enthalten korrekte Hin- und Rückrunden', () => {
  const mini = createLeague(CLUBS[0]!.id, CLUBS.slice(0, 8).map(club => club.id));
  assert.equal(mini.rounds.length, 7);
  assert.ok(mini.rounds.every(round => round.length === 4));
  assert.equal(new Set(mini.rounds.flat().map(fixtureKey)).size, 28);
  assert.equal(mini.rounds.flat().filter(fixture => fixture.score === null).length, 28);

  const league = createLeague(CLUBS[0]!.id, CLUBS.map(club => club.id));
  assert.equal(league.rounds.length, 38);
  assert.ok(league.rounds.every(round => round.length === 10));
  const pairs = league.rounds.flat().map(fixture => fixtureKey(fixture));
  assert.equal(pairs.length, 380);
  assert.equal(new Set(pairs).size, 190);
  const orientations = new Set(league.rounds.flat().map(fixture => fixture.teams.join('/')));
  assert.equal(orientations.size, 380);
});

test('Jeder Spieltag wird genau einmal abgeschlossen und simuliert alle anderen Ergebnisse reproduzierbar', () => {
  const run = (): League => {
    const league = createLeague(CLUBS[7]!.id, CLUBS.map(club => club.id), 5);
    for (let round = 0; round < 38; round++) {
      const fixture = prepareLeagueFixture(league);
      assert.ok(fixture);
      assert.equal(fixture.teams.includes(league.userTeam), true);
      assert.equal(finishLeagueRound(league, [round % 4, (round + 2) % 3]), true);
    }
    assert.equal(league.finished, true);
    assert.equal(prepareLeagueFixture(league), null);
    assert.ok(league.rounds.flat().every(fixture => fixture.score));
    return league;
  };
  const first = run(), again = run();
  assert.deepEqual(first, again);
  const standings = leagueTable(first);
  assert.equal(standings.length, 20);
  assert.ok(standings.every(team => team.played === 38));
  assert.equal(standings.reduce((sum, team) => sum + team.points, 0), standings.reduce((sum, team) => sum + 3 * team.wins + team.draws, 0));
});

test('Liga speichert den Abpfiff ohne Doppelwertung und bleibt getrennt vom Pokal', () => {
  const storage = new MemoryStorage(), league = createLeague(CLUBS[2]!.id, CLUBS.map(club => club.id));
  const first = prepareLeagueFixture(league);
  assert.ok(first);
  finishLeagueRound(league, [3, 1]);
  saveLeague(league, storage);
  const restored = loadLeague(storage);
  assert.ok(restored);
  assert.equal(leagueTable(restored).find(team => team.teamId === league.userTeam)?.played, 1);
  const next = prepareLeagueFixture(restored);
  assert.ok(next);
  assert.equal(next.score, null);
  assert.equal(leagueTable(restored).find(team => team.teamId === league.userTeam)?.played, 1);
  assert.equal(storage.getItem('flutlicht.cup'), null);
  saveLeague(null, storage);
  assert.equal(loadLeague(storage), null);
});

test('Sieben Mini-Liga-Spieltage ergeben 28 Ergebnisse und lassen sich auf 20 Vereine erweitern', () => {
  const mini = createLeague(CLUBS[3]!.id, CLUBS.slice(0, 8).map(club => club.id));
  for (let round = 0; round < 7; round++) {
    assert.ok(prepareLeagueFixture(mini));
    assert.equal(finishLeagueRound(mini, [2, round % 3]), true);
  }
  assert.equal(mini.finished, true);
  assert.equal(mini.rounds.flat().filter(fixture => fixture.score).length, 28);
  assert.ok(leagueTable(mini).every(team => team.played === 7));
  const restoredMini = loadLeagueFromMemory(mini);
  assert.equal(restoredMini.teamIds.length, 8);
  const expanded = expandLeague(restoredMini, CLUBS);
  assert.equal(expanded.teamIds.length, 20);
  assert.equal(expanded.rounds.length, 38);
  const userResults = expanded.rounds.flat().filter(fixture => fixture.score && fixture.teams.includes(mini.userTeam));
  assert.equal(userResults.length, 7);
  assert.equal(expanded.finished, false);
});

test('Acht-Team-Spielstand migriert Hin- und Rückrundenergebnisse auf stabile Vereinskennungen', () => {
  const storage = new MemoryStorage(), old = createLeague(CLUBS[0]!.id, CLUBS.slice(0, 8).map(club => club.id));
  old.rounds[0]![0]!.score = [2, 1];
  const returnLeg = old.rounds.map(round => round.map(fixture => ({ teams: [fixture.teams[1], fixture.teams[0]] as [string, string], score: null })));
  const oldFull: League = { ...old, rounds: [...old.rounds, ...returnLeg], finished: true };
  oldFull.rounds[7]![0]!.score = [0, 3];
  saveLeague(oldFull, storage);
  const migrated = loadLeague(storage);
  assert.ok(migrated);
  assert.equal(migrated.teamIds.length, 20);
  assert.equal(migrated.rounds.length, 38);
  const retained = migrated.rounds.flat().filter(fixture => fixture.score !== null);
  assert.equal(retained.length, 2);
  const firstPair = migrated.rounds.flat().find(fixture => fixture.teams[0] === old.rounds[0]![0]!.teams[0] && fixture.teams[1] === old.rounds[0]![0]!.teams[1]);
  const returnPair = migrated.rounds.flat().find(fixture => fixture.teams[0] === oldFull.rounds[7]![0]!.teams[0] && fixture.teams[1] === oldFull.rounds[7]![0]!.teams[1]);
  assert.deepEqual(firstPair?.score, [2, 1]);
  assert.deepEqual(returnPair?.score, [0, 3]);
});

function loadLeagueFromMemory(league: League): League {
  const storage = new MemoryStorage();
  saveLeague(league, storage);
  const migrated = loadLeague(storage);
  assert.ok(migrated);
  return migrated;
}

test('Ungültige lokale Ligadaten werden verworfen', () => {
  const storage = new MemoryStorage();
  storage.setItem('flutlicht.league', '{');
  assert.equal(loadLeague(storage), null);
  storage.setItem('flutlicht.league', JSON.stringify({ teamIds: [CLUBS[0]!.id], rounds: [], size: 3 }));
  assert.equal(loadLeague(storage), null);
});
