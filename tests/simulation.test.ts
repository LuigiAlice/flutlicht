import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, STEP, BALL_RADIUS, formationPositions, isOffsidePosition, segmentCircle } from '../src/simulation.js';
import { FORMATS } from '../src/data.js';

function advance(match: Match, seconds: number): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) match.step();
}

test('Aufstellungen haben die richtige Größe und wechseln die Seiten', () => {
  for (const size of [3, 5, 7, 11]) {
    const field = FORMATS[size];
    const home = formationPositions(field, 0), second = formationPositions(field, 0, 2);
    assert.equal(home.length, size);
    assert.equal(home.filter(p => p.keeper).length, 1);
    assert.equal(home[0].x, -second[0].x);
    const match = new Match({ size });
    assert.equal(match.active().length, size * 2);
    assert.equal(match.active(0).length, size);
  }
});

test('Training enthält einen Spieler und setzt Ball und Spieler zurück', () => {
  const match = new Match({ mode: 'training' });
  assert.equal(match.active().length, 1);
  const x = match.players[0].x;
  for (let i = 0; i < 60; i++) match.step({ moveX: 1 });
  assert.ok(match.players[0].x > x + 3);
  assert.equal(match.ball.owner, match.players[0].id);
  match.step({ actions: [{ type: 'reset' }] });
  assert.equal(match.players[0].x, x);
  assert.equal(match.ball.vx, 0);
});

test('Sprint und Bremsen haben messbare Wirkung', () => {
  const walk = new Match({ mode: 'training' }), sprint = new Match({ mode: 'training' });
  for (let i = 0; i < 60; i++) {
    walk.step({ moveX: 1 });
    sprint.step({ moveX: 1, sprint: true });
  }
  assert.ok(sprint.players[0].x > walk.players[0].x + 1);
  assert.ok(sprint.players[0].stamina < walk.players[0].stamina);
  advance(sprint, 0.6);
  assert.ok(Math.hypot(sprint.players[0].vx, sprint.players[0].vz) < 0.01);
});

test('Zehn flache Trainingsschüsse aus verschiedenen Winkeln zählen genau einmal', () => {
  for (let i = 0; i < 10; i++) {
    const match = new Match({ mode: 'training' });
    const p = match.players[0], z = (i - 4.5) * 0.48;
    p.x = 11; p.z = z; p.angle = 0;
    Object.assign(match.ball, { x: 11.65, z, owner: p.id, vx: 0, vz: 0, vy: 0 });
    match.step({ moveX: 7, moveZ: -z, actions: [{ type: 'shoot', charge: 0.2 }] });
    advance(match, 0.7);
    assert.equal(match.drainEvents().filter(e => e.type === 'goal').length, 1, 'Schuss ' + (i + 1));
  }
});

test('Torlinie zählt erst den ganzen Ball und nur innerhalb des Tores', () => {
  const match = new Match();
  const half = match.field.length / 2;
  Object.assign(match.ball, { x: half + BALL_RADIUS * 0.5, z: 0, y: BALL_RADIUS, vx: 0, vz: 0, vy: 0, owner: null });
  match.updateBall(STEP);
  assert.deepEqual(match.score, [0, 0]);
  Object.assign(match.ball, { x: half + BALL_RADIUS + 0.01, z: 0, vx: 1 });
  match.updateBall(STEP);
  assert.deepEqual(match.score, [1, 0]);
  advance(match, 0.1);
  assert.deepEqual(match.score, [1, 0]);

  const wide = new Match();
  Object.assign(wide.ball, { x: half + BALL_RADIUS + 0.05, z: wide.field.goalWidth / 2 + 0.5, y: BALL_RADIUS, vx: 1, vz: 0, vy: 0, owner: null });
  wide.updateBall(STEP);
  assert.deepEqual(wide.score, [0, 0]);
  assert.equal(wide.phase, 'restart');
});

test('Schnelle Bälle treffen Pfosten und Latte auch zwischen Bildern', () => {
  assert.notEqual(segmentCircle(-5, 0, 5, 0, 0, 0, 0.3), null);
  const match = new Match();
  Object.assign(match.ball, { x: 16.8, z: match.field.goalWidth / 2, y: BALL_RADIUS, vx: 100, vz: 0, vy: 0, owner: null });
  match.updateBall(STEP);
  assert.ok(match.drainEvents().some(e => e.type === 'post'));
  assert.ok(match.ball.vx < 0);
  const bar = new Match();
  Object.assign(bar.ball, { x: 16.8, z: 0, y: bar.field.goalHeight, vx: 100, vz: 0, vy: 0, owner: null });
  bar.updateBall(STEP);
  assert.ok(bar.drainEvents().some(e => e.type === 'post'));
  assert.deepEqual(bar.score, [0, 0]);
});

test('Aus am Seitenrand ergibt den richtigen Neustart', () => {
  for (const size of [3, 11]) {
    const match = new Match({ size });
    Object.assign(match.ball, { x: 0, z: match.field.width / 2 + BALL_RADIUS + 0.01, y: BALL_RADIUS, vx: 0, vz: 1, vy: 0, owner: null, lastTouch: 1 });
    match.updateBall(STEP);
    assert.equal(match.phase, 'restart');
    assert.equal(match.restart?.type, size === 11 ? 'throwIn' : 'kickIn');
    if (match.restart && 'team' in match.restart) assert.equal(match.restart.team, 1);
    advance(match, 1.2);
    assert.equal(match.phase, 'playing');
    assert.equal(match.player(match.ball.owner)?.team, 1);
  }
});

test('Passwahl berücksichtigt Richtung und löst den Kontrollwechsel aus', () => {
  const match = new Match({ size: 5 });
  const owner = match.player(match.controlled)!;
  const mates = match.active(0).filter(p => !p.keeper && p.id !== owner.id);
  Object.assign(owner, { x: 0, z: 0 });
  Object.assign(mates[0], { x: 5, z: 0 });
  Object.assign(mates[1], { x: -5, z: 0 });
  assert.equal(match.bestPass(owner, 1, 0, false)?.id, mates[0].id);
  assert.equal(match.bestPass(owner, -1, 0, false)?.id, mates[1].id);
  match.kickPass(owner, mates[0]);
  assert.equal(match.controlled, mates[0].id);
  assert.equal(match.stats[0].passes, 1);
  assert.equal(match.ball.owner, null);
  Object.assign(match.ball, { x: mates[0].x, z: mates[0].z, y: BALL_RADIUS });
  mates[0].touchCooldown = 0;
  match.contacts();
  assert.equal(match.stats[0].completed, 1);
});

test('Flanke hebt den Ball und Grätsche reicht weiter als ein Tackling', () => {
  const match = new Match({ size: 5 });
  const owner = match.player(match.controlled)!;
  match.handleAction({ type: 'lob', charge: 0.6 });
  assert.ok(match.ball.vy > 3); assert.equal(match.stats[0].passes, 1);
  assert.equal(match.ball.owner, null); assert.equal(match.pendingPass?.from, owner.id);

  for (const slide of [false, true]) {
    const defense = new Match({ size: 5 });
    const defender = defense.player(defense.controlled)!;
    const attacker = defense.active(1).find(p => !p.keeper)!;
    Object.assign(defender, { x: 0, z: 0, angle: 0 });
    Object.assign(attacker, { x: 1.5, z: 0 });
    defense.ball.owner = attacker.id; defense.tackleProtection = 0;
    defense.handleAction({ type: slide ? 'lob' : 'shoot' });
    assert.equal(defense.ball.owner, slide ? defender.id : attacker.id);
    assert.equal(defender.tackleCooldown, slide ? 1.15 : 0.75);
  }
});

test('Abseits wird beim Pass bestimmt und nur bei Beteiligung gepfiffen', () => {
  const match = new Match({ size: 7 });
  const opponents = match.active(1);
  opponents.forEach((p, i) => { p.x = 10 + i; p.z = 8; });
  const target = match.active(0).at(-1)!;
  target.x = 16; target.z = 0;
  assert.equal(isOffsidePosition(target, { x: 4, z: 0 }, opponents, 1), true);
  assert.equal(isOffsidePosition({ x: -2, z: 0 }, { x: -5, z: 0 }, opponents, 1), false);
  match.pendingPass = { from: 1, team: 0, target: target.id, offside: true };
  Object.assign(match.ball, { x: target.x, z: target.z, owner: null, y: BALL_RADIUS });
  match.contacts();
  assert.equal(match.phase, 'restart');
  assert.equal(match.restart?.type, 'freeKick');
});

test('Direkter Kopfball prüft Abseits, bevor der Schuss den Passstatus löscht', () => {
  const match = new Match({ size: 7 });
  const passer = match.active(0).find(p => !p.keeper)!;
  const header = match.active(0).at(-1)!;
  match.active(1).forEach((p, i) => { p.x = 10 + i; p.z = 10; });
  Object.assign(passer, { x: 4, z: 0 }); Object.assign(header, { x: 18, z: 0 });
  Object.assign(match.ball, { x: passer.x, z: passer.z, y: BALL_RADIUS, owner: passer.id });
  match.controlled = passer.id;
  match.kickPass(passer, header);
  assert.equal(match.pendingPass?.offside, true);

  Object.assign(match.ball, { x: header.x + 0.4, z: header.z, y: 1.1, owner: null, vx: 0, vz: 0, vy: 0 });
  match.controlled = header.id;
  match.handleAction({ type: 'shoot' });
  assert.equal(match.phase, 'restart');
  assert.equal(match.restart?.type, 'freeKick');
  if (match.restart && 'team' in match.restart) assert.equal(match.restart.team, 1);
  assert.equal(match.stats[0].shots, 0);
  assert.ok(match.drainEvents().some(e => e.type === 'offside'));
});

test('Halbzeit, Seitenwechsel, Abpfiff und Pause sind eindeutig', () => {
  const match = new Match();
  match.pause(); match.step(); assert.equal(match.clock, 0);
  match.resume(); match.clock = match.field.halfSeconds - STEP / 2; match.step();
  assert.equal(match.phase, 'halftime');
  match.nextHalf();
  assert.equal(match.half, 2); assert.equal(match.direction(0), -1);
  match.clock = match.field.halfSeconds - STEP / 2; match.step();
  assert.equal(match.phase, 'finished');
  const elapsed = match.elapsed; match.step(); assert.equal(match.elapsed, elapsed);
});

test('Auswechslungen ersetzen Spieler bei Unterbrechung und sind begrenzt', () => {
  const match = new Match({ size: 11 });
  assert.equal(match.requestSubstitution(1), true);
  assert.equal(match.requestSubstitution(1), false);
  assert.equal(match.requestSubstitution(2), true);
  assert.equal(match.requestSubstitution(3), true);
  assert.equal(match.requestSubstitution(4), false);
  assert.ok(match.player(1));
  match.queueRestart('freeKick', 0, 0, 0); match.takeRestart();
  assert.equal(match.player(1), undefined); assert.equal(match.player(2), undefined);
  assert.equal(match.active(0).length, 11);
  assert.deepEqual(match.active(0).filter(p => p.shirtNumber > 11).map(p => p.shirtNumber).sort(), [12, 13, 14]);
  assert.equal(match.substitute(4), false);
  match.kickoff(0);
  for (const p of match.active(0)) assert.equal(p.keeper, p.index === 0);
});

test('Simulation bleibt bei allen Feldgrößen numerisch stabil', () => {
  for (const size of [3, 5, 7, 11]) {
    const match = new Match({ size });
    match.kickoff(1);
    for (let i = 0; i < 600; i++) match.step();
    for (const p of match.active()) assert.ok([p.x, p.z, p.vx, p.vz, p.angle].every(Number.isFinite));
    assert.ok([match.ball.x, match.ball.y, match.ball.z].every(Number.isFinite));
  }
});

test('Torwart hält den Ball und eröffnet das Spiel', () => {
  const match = new Match();
  const keeper = match.active(1).find(p => p.keeper)!;
  Object.assign(match.ball, { x: keeper.x - 0.3, z: keeper.z, y: BALL_RADIUS, vx: 4, vz: 0, vy: 0, owner: null });
  match.contacts();
  assert.equal(match.ball.owner, keeper.id);
  match.updateBall(STEP);
  assert.equal(match.ball.owner, keeper.id);
  advance(match, 1.5);
  assert.ok(match.drainEvents().some(e => e.type === 'save'));
  assert.ok(match.stats[1].passes > 0);
});

test('Torwart darf nur im eigenen Strafraum fangen und ist außerhalb normal spielbar', () => {
  const match = new Match({ size: 11 });
  const keeper = match.active(0).find(p => p.keeper)!;
  const opponents = match.active(1);
  Object.assign(keeper, { x: -40, z: 0, touchCooldown: 0 });
  Object.assign(match.ball, { x: keeper.x + 0.3, z: keeper.z, y: 1.2, vx: 0, vz: 0, vy: 0, owner: null });
  match.contacts();
  assert.equal(match.ball.owner, keeper.id);
  assert.equal(match.ball.y, 1.15);

  Object.assign(keeper, { x: -30, touchCooldown: 0 });
  Object.assign(match.ball, { x: keeper.x + 0.5, z: keeper.z, y: 1.15, vx: 0, vz: 0, vy: 0, owner: keeper.id });
  match.updateBall(STEP);
  assert.equal(match.ball.owner, keeper.id);
  assert.equal(match.ball.y, BALL_RADIUS);

  const challenger = opponents.find(p => !p.keeper)!;
  Object.assign(challenger, { x: keeper.x - 1.1, z: keeper.z, angle: 0, tackleCooldown: 0 });
  match.tackleProtection = 0;
  match.tackle(challenger);
  assert.equal(match.ball.owner, challenger.id);

  for (const p of match.active()) if (p.id !== keeper.id) Object.assign(p, { x: 0, z: 30 });
  Object.assign(match.ball, { x: keeper.x - 0.25, z: keeper.z, y: BALL_RADIUS, vx: 0, vz: 0, vy: 0, owner: null });
  keeper.touchCooldown = 0;
  match.contacts();
  assert.equal(match.ball.owner, keeper.id);
  assert.equal(match.ball.y, BALL_RADIUS);

  Object.assign(match.ball, { x: keeper.x - 0.25, z: keeper.z, y: 1.2, vx: 0, vz: 0, vy: 0, owner: null });
  keeper.touchCooldown = 0;
  match.contacts();
  assert.equal(match.ball.owner, null);
  assert.equal(match.ball.vy, -1);
});

test('Foul im Strafraum führt zu Strafstoß und Karten', () => {
  const match = new Match({ size: 11 });
  const defender = match.active(0).find(p => !p.keeper)!;
  const victim = match.active(1).find(p => !p.keeper)!;
  victim.x = -48; victim.z = 1;
  match.foul(defender, victim);
  assert.equal(match.restart?.type, 'penalty');
  if (match.restart && 'x' in match.restart) assert.equal(match.restart.x, -41.5);
  assert.equal(defender.cards, 1);
  match.foul(defender, victim);
  assert.equal(defender.sentOff, true);
  assert.equal(match.stats[0].red, 1);
});

test('Nach Platzverweis des Torwarts übernimmt ein Feldspieler den Abstoß', () => {
  const match = new Match({ size: 11 });
  const keeper = match.active(1).find(p => p.keeper)!;
  const victim = match.active(0).find(p => !p.keeper)!;
  keeper.cards = 1;
  match.foul(keeper, victim);
  assert.equal(keeper.sentOff, true);

  match.queueRestart('goalKick', 1, match.field.length / 2 - 3, 0);
  match.takeRestart();
  const taker = match.player(match.ball.owner);
  assert.equal(match.phase, 'playing');
  assert.equal(match.restart, null);
  assert.ok(taker && taker.team === 1 && !taker.keeper);
  assert.equal(match.heldRestart, 'goalKick');
});

test('Formation und Ausweichtrikot werden übernommen', () => {
  const match = new Match({ size: 11, formation: '442', awayKit: true });
  const fieldPlayers = match.active(0).filter(p => !p.keeper);
  const counts = [...new Set(fieldPlayers.map(p => p.baseX))].map(x => fieldPlayers.filter(p => p.baseX === x).length);
  assert.deepEqual(counts, [4, 4, 2]);
  assert.notEqual(match.clubs[1].color, new Match().clubs[1].color);
});

test('Fünf vollständige Kleinfeldpartien erreichen nach der Pause den Abpfiff', () => {
  for (const difficulty of ['easy', 'normal', 'hard', 'normal', 'hard'] as const) {
    const match = new Match({ size: 3, difficulty });
    let halves = 0, steps = 0;
    while (match.phase !== 'finished' && steps++ < 25000) {
      match.controlled = -1; // Beide Mannschaften werden im Integrationstest gesteuert.
      match.step();
      if (match.phase === 'halftime') { halves++; match.nextHalf(); }
      match.drainEvents();
    }
    assert.equal(match.phase, 'finished');
    assert.equal(halves, 1);
    assert.ok(match.stats.some(s => s.shots > 0));
  }
});
