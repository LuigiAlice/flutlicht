import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, STEP, BALL_RADIUS } from '../src/simulation.js';
import { tacticalTargets } from '../src/tactics.js';
import { chargeDetails } from '../src/controls.js';

test('Passaufladung zeigt eine reproduzierbare Richtung und Kraft', () => {
  assert.deepEqual(chargeDetails(0, 0, 0.4), { direction: 'Vorwärts', power: 40 });
  assert.deepEqual(chargeDetails(0, 1, 0.5), { direction: 'Rechts', power: 50 });
  assert.deepEqual(chargeDetails(-1, -1, 1.2), { direction: 'Rückwärts links', power: 100 });
});

test('Torwiederholung begrenzt den Speicher auf sechs Sekunden und verändert kein Ergebnis', () => {
  const match = new Match({ mode: 'training' });
  for (let i = 0; i < 500; i++) match.step();
  const before = { score: [...match.score], elapsed: match.elapsed, clock: match.clock };
  const replay = match.createGoalReplay(0);
  assert.equal(replay.frames.length, 361);
  assert.equal(replay.minute, 1);
  assert.equal(replay.scorer, match.clubs[0].squad[0]);
  replay.frames[0].players[0]!.x = 999;
  assert.notEqual(match.createGoalReplay(0).frames[0]!.players[0]!.x, 999);
  assert.deepEqual({ score: match.score, elapsed: match.elapsed, clock: match.clock }, before);
  const disabled = new Match({ mode: 'training', replayEnabled: false });
  for (let i = 0; i < 500; i++) disabled.step();
  assert.equal(disabled.createGoalReplay(0).frames.length, 0);
});

test('Passhilfe berücksichtigt denselben blockierten Startpass', () => {
  const match = new Match({ size: 7 }), passer = match.active(0).find(p => !p.keeper)!;
  const [direct, angled] = match.active(0).filter(p => !p.keeper && p.id !== passer.id);
  Object.assign(passer, { x: -15, z: 0 }); Object.assign(direct, { x: -7, z: 0 }); Object.assign(angled, { x: -7, z: 3 });
  const defenders = match.active(1).filter(p => !p.keeper);
  defenders.forEach(p => Object.assign(p, { x: 20, z: 20 })); Object.assign(defenders[0], { x: -11, z: 0 });
  assert.equal(match.bestPass(passer, 1, 0, false)?.id, direct.id);
  assert.equal(match.bestPass(passer, 1, 0, true)?.id, angled.id);
});

test('Steilpass führt denselben Empfänger weiter in den Lauf', () => {
  const regular = new Match({ size: 7 }), through = new Match({ size: 7 });
  for (const [match, isThrough] of [[regular, false], [through, true]] as const) {
    const passer = match.active(0).find(p => !p.keeper)!;
    const receiver = match.active(0).find(p => !p.keeper && p.id !== passer.id)!;
    Object.assign(passer, { x: -10, z: 0 }); Object.assign(receiver, { x: -2, z: 0, vx: 0, vz: 4 });
    Object.assign(match.ball, { x: passer.x + 0.7, z: 0, owner: passer.id });
    match.kickPass(passer, receiver, 0.5, isThrough);
  }
  assert.ok(Math.abs(through.ball.vz) > Math.abs(regular.ball.vz));
});

test('Mannschaftspositionen trennen Druck, Absicherung und Unterstützung', () => {
  const match = new Match({ size: 11 });
  const ball = match.ball, players = match.active();
  Object.assign(ball, { x: 0, z: 0, vx: 0, vz: 0 });
  const opponent = match.active(1).find(p => !p.keeper)!;
  const defending = tacticalTargets({ field: match.field, team: 0, direction: 1, style: 'defensive', players, ball, owner: opponent });
  assert.equal([...defending.values()].filter(p => p.pressing).length, 1);
  const presser = [...defending.values()].find(p => p.pressing)!;
  assert.ok(presser.x < ball.x);
  assert.ok([...defending.values()].some(p => !p.pressing && p.x < presser.x));
  const owner = match.active(0).find(p => !p.keeper)!;
  const defensive = tacticalTargets({ field: match.field, team: 0, direction: 1, style: 'defensive', players, ball, owner });
  const attacking = tacticalTargets({ field: match.field, team: 0, direction: 1, style: 'attacking', players, ball, owner });
  assert.notDeepEqual([...defensive.values()], [...attacking.values()]);
  assert.equal(attacking.has(owner.id), false);
  match.setTactics('attacking'); assert.equal(match.options.tactics, 'attacking');
});

test('Strafstoß ordnet Spieler ein und wartet auf den Schuss', () => {
  const match = new Match({ size: 11 });
  match.queueRestart('penalty', 0, 41.5, 0); match.takeRestart();
  const keeper = match.active(1).find(p => p.keeper)!;
  assert.ok(keeper.x > 52.3);
  for (const p of match.active()) if (p.id !== match.ball.owner && p.id !== keeper.id) {
    assert.ok(Math.hypot(p.x - 41.5, p.z) >= 9.14);
  }
  const taker = match.player(match.ball.owner)!;
  const x = taker.x;
  for (let i = 0; i < 60; i++) match.step({ moveX: 1 });
  assert.equal(taker.x, x); assert.equal(match.heldRestart, 'penalty');
  match.step({ actions: [{ type: 'shoot', charge: 0.3 }] });
  assert.equal(match.heldRestart, null); assert.equal(match.stats[0].shots, 1);
});

test('Freistoß bildet eine Mauer und der Gegner führt selbst aus', () => {
  const match = new Match({ size: 11 });
  match.queueRestart('freeKick', 1, -30, 0); match.takeRestart();
  const wall = match.active(0).filter(p => !p.keeper && Math.abs(p.x + 39.15) < 0.1 && Math.abs(p.z) < 1);
  assert.equal(wall.length, 3);
  for (let i = 0; i < 60; i++) { match.controlled = -1; match.step(); }
  assert.equal(match.heldRestart, null); assert.equal(match.stats[1].shots, 1);
});

test('Ballannahme und Schussdrall verändern die Ballbewegung', () => {
  const match = new Match({ mode: 'training' }), p = match.players[0];
  p.angle = Math.PI / 2;
  match.kickBall(p, 1, 0, 10, 1, 'shoot');
  assert.notEqual(match.ball.spin, 0);
  match.updateBall(STEP); assert.notEqual(match.ball.vz, 0);
  for (const speed of [5, 25]) {
    const receiving = new Match({ mode: 'training' }), player = receiving.players[0];
    player.angle = 0; player.touchCooldown = 0;
    Object.assign(receiving.ball, { x: player.x + 0.5, z: player.z, y: BALL_RADIUS, owner: null, vx: speed, vz: 0 });
    receiving.contacts();
    assert.equal(receiving.ball.owner, speed === 5 ? player.id : null);
  }
});

test('Ballführung hält beim Laufen, Sprinten und Bremsen den Ball spielbar', () => {
  for (const sprint of [false, true]) {
    const match = new Match({ mode: 'training' }), p = match.players[0];
    for (let i = 0; i < 180; i++) {
      match.step({ moveX: i < 60 ? 1 : 0, sprint });
      assert.equal(match.ball.owner, p.id, `Ballverlust bei Schritt ${i}, Sprint ${sprint}`);
      assert.ok(Math.hypot(p.x - match.ball.x, p.z - match.ball.z) < 1.8);
    }
    match.handleAction({ type: 'shoot' }); assert.equal(match.stats[0].shots, 1);
  }
});

test('Eckball und Einwurf lösen keinen direkten Abseitspfiff aus', () => {
  for (const type of ['corner', 'throwIn', 'goalKick'] as const) {
    const match = new Match({ size: 11 });
    match.queueRestart(type, 0, 30, 20); match.takeRestart();
    const taker = match.player(match.ball.owner)!;
    const target = match.active(0).find(p => !p.keeper && p.id !== taker.id)!;
    target.x = 48; match.kickPass(taker, target);
    assert.deepEqual(match.pendingPass?.offsidePlayers, []);
  }
});

test('Simulierte Großfeldpartie endet mit CPU-Wechseln und stabilen Aufstellungen', () => {
  const match = new Match({ size: 11 });
  let steps = 0;
  while (match.phase !== 'finished' && steps++ < 50000) {
    match.controlled = -1; match.step(); match.drainEvents();
    if (match.phase === 'halftime') match.nextHalf();
  }
  assert.equal(match.phase, 'finished');
  for (const team of [0, 1]) assert.equal(match.active(team).length, 11 - match.stats[team].red);
  assert.ok(match.substitutions[1] > 0);
  assert.ok(match.stats.some(s => s.shots > 0));
});

test('Doppelpass führt zu einem spielbaren Nachschuss', () => {
  const match = new Match({ size: 3 });
  const first = match.player(match.controlled)!, second = match.active(0).find(p => !p.keeper && p.id !== first.id)!;
  Object.assign(first, { x: -5, z: 0, angle: 0, vx: 0, vz: 0 });
  Object.assign(second, { x: 0, z: 0, angle: Math.PI, vx: 0, vz: 0 });
  for (const p of match.active(1)) Object.assign(p, { z: 10, x: 10 });
  Object.assign(match.ball, { x: -4.3, z: 0, owner: first.id, vx: 0, vz: 0, vy: 0 });
  const waitFor = (id: number): void => {
    for (let i = 0; i < 180 && match.ball.owner !== id; i++) match.step();
    assert.equal(match.ball.owner, id);
  };
  match.handleAction({ type: 'pass', charge: 0.4 }); waitFor(second.id);
  match.handleAction({ type: 'pass', charge: 0.4 }); waitFor(first.id);
  match.handleAction({ type: 'shoot', charge: 0.2 });
  assert.equal(match.stats[0].completed, 2); assert.equal(match.stats[0].shots, 1);
});

test('Q startet einen Lauf, mit Kurzpass läuft der Passgeber nach', () => {
  const match = new Match({ size: 3 }), passer = match.player(match.controlled)!;
  const teammate = match.bestPass(passer, 1, 0)!;
  match.handleAction({ type: 'switch' }, { moveX: 1 });
  assert.equal(match.controlled, passer.id);
  assert.ok(match.aiIntent(teammate).x > 0.9);
  match.handleAction({ type: 'pass', charge: 0.4, oneTwo: true });
  assert.equal(match.controlled, teammate.id);
  assert.ok(match.aiIntent(passer).x > 0.9);
  assert.equal(match.aiIntent(passer).sprint, true);
  match.elapsed += 3;
  assert.notEqual(match.aiIntent(passer).sprint, true);
});

test('Ein Verteidiger kann einen Pass vor dem Empfänger abfangen', () => {
  const match = new Match({ size: 3 });
  const passer = match.player(match.controlled)!, receiver = match.active(0).find(p => !p.keeper && p.id !== passer.id)!;
  const defender = match.active(1).find(p => !p.keeper)!;
  Object.assign(passer, { x: -5, z: 0, angle: 0, vx: 0, vz: 0 });
  Object.assign(receiver, { x: 3, z: 0, angle: Math.PI, vx: 0, vz: 0 });
  Object.assign(defender, { x: -1, z: 0, angle: Math.PI, vx: 0, vz: 0, touchCooldown: 0 });
  Object.assign(match.ball, { x: -4.3, z: 0, owner: passer.id, vx: 0, vz: 0, vy: 0 });
  match.handleAction({ type: 'pass', charge: 0.4 });
  for (let i = 0; i < 120 && match.ball.owner === null; i++) match.step();
  assert.equal(match.player(match.ball.owner)?.team, 1); assert.equal(match.stats[0].completed, 0);
});
