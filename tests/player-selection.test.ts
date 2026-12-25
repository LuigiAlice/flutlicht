import test from 'node:test';
import assert from 'node:assert/strict';
import { BALL_RADIUS, Match, STEP } from '../src/simulation.js';

function setup() {
  const match = new Match({ size: 5 });
  const outfield = match.active(0).filter(p => !p.keeper);
  outfield.forEach((p, i) => Object.assign(p, { x: -20 + i * 5, z: 15, vx: 0, vz: 0 }));
  return { match, outfield, opponent: match.active(1).find(p => !p.keeper)! };
}

test('Eigener Ballbesitz übernimmt sofort den tatsächlichen Ballführer inklusive Torwart', () => {
  const { match, outfield } = setup();
  for (const owner of [outfield[0], match.active(0).find(p => p.keeper)!]) {
    Object.assign(match.ball, { owner: owner.id, x: owner.x + 0.6, z: owner.z, vx: 0, vz: 0 });
    match.step();
    assert.equal(match.controlled, owner.id);
  }
});

test('Bei gegnerischem Ballbesitz wechselt die Kontrolle zum erreichbaren Verteidiger', () => {
  const { match, outfield, opponent } = setup();
  Object.assign(opponent, { x: 0, z: 0, vx: 0, vz: 0 });
  Object.assign(outfield[0], { x: -1, z: 0 });
  Object.assign(outfield[1], { x: -9, z: 0 });
  Object.assign(match.ball, { owner: opponent.id, x: 0, z: 0, vx: 0, vz: 0 });
  match.controlled = outfield[1].id;
  match.updateControlledPlayer();
  assert.equal(match.controlled, outfield[0].id);
});

test('Bei freiem Ball zählt der erwartete Abfangpunkt auf der Laufbahn', () => {
  const { match, outfield } = setup();
  Object.assign(outfield[0], { x: -1.1, z: 0 });
  Object.assign(outfield[1], { x: 4, z: 0 });
  Object.assign(match.ball, { owner: null, x: 0, z: 0, y: BALL_RADIUS, vx: 8, vz: 0, vy: 0 });
  match.controlled = outfield[0].id;
  match.elapsed = 1;
  match.updateControlledPlayer();
  assert.equal(match.controlled, outfield[1].id);
});

test('Manueller Wechsel bleibt kurz aktiv und endet bei Ballbesitzwechsel', () => {
  const { match, outfield, opponent } = setup();
  Object.assign(opponent, { x: 0, z: 0, vx: 0, vz: 0 });
  Object.assign(outfield[0], { x: -1, z: 0 });
  Object.assign(outfield[1], { x: -5, z: 0 });
  Object.assign(match.ball, { owner: opponent.id, x: 0, z: 0, vx: 0, vz: 0 });
  match.controlled = outfield[0].id;
  match.updateControlledPlayer();
  match.handleAction({ type: 'switch' });
  assert.equal(match.controlled, outfield[1].id);
  match.elapsed += 0.4; match.updateControlledPlayer();
  assert.equal(match.controlled, outfield[1].id);
  match.elapsed += 0.6; match.updateControlledPlayer();
  assert.equal(match.controlled, outfield[0].id);
  match.handleAction({ type: 'switch' });
  match.ball.owner = outfield[0].id; match.updateControlledPlayer();
  assert.equal(match.controlled, outfield[0].id);
});

test('Pass bleibt beim Empfänger und abgefangener Pass löst die Abwehrwahl aus', () => {
  const { match, outfield, opponent } = setup();
  const [passer, receiver, defender] = outfield;
  Object.assign(passer, { x: -5, z: 0 });
  Object.assign(receiver, { x: 5, z: 0 });
  Object.assign(defender, { x: 0, z: 0 });
  match.controlled = passer.id; match.ball.owner = passer.id;
  match.kickPass(passer, receiver);
  match.updateControlledPlayer();
  assert.equal(match.controlled, receiver.id);
  Object.assign(opponent, { x: 0, z: 0, vx: 0, vz: 0 });
  Object.assign(match.ball, { owner: opponent.id, x: 0, z: 0, vx: 0, vz: 0 });
  match.pendingPass = null; match.updateControlledPlayer();
  assert.equal(match.controlled, defender.id);
});

test('Wechselvorschau entspricht Q und ersetzt unerreichbare Empfänger bei Abprallern', () => {
  const { match, outfield, opponent } = setup();
  Object.assign(opponent, { x: 0, z: 0, vx: 0, vz: 0 });
  Object.assign(match.ball, { owner: opponent.id, x: 0, z: 0, vx: 0, vz: 0 });
  match.controlled = outfield[2].id;
  const suggested = match.suggestedControlledPlayer;
  assert.notEqual(suggested, null);
  match.switchPlayer();
  assert.equal(match.controlled, suggested);

  const lostReceiver = outfield[0];
  lostReceiver.substituted = true;
  match.pendingPass = { from: opponent.id, team: 0, target: lostReceiver.id, offside: false };
  Object.assign(match.ball, { owner: null, x: 0, z: 0, y: 1.2, vx: 4, vz: 5, vy: -2 });
  const reboundChoice = match.suggestedControlledPlayer;
  assert.ok(reboundChoice !== null && match.active(0).some(player => player.id === reboundChoice));
  match.updateControlledPlayer();
  assert.ok(match.active(0).some(player => player.id === match.controlled));
});

test('Ausgeschlossene Spieler werden übersprungen und KI-Simulation bleibt unberührt', () => {
  const { match, outfield, opponent } = setup();
  Object.assign(opponent, { x: 0, z: 0, vx: 0, vz: 0 });
  Object.assign(outfield[0], { x: -1, z: 0, sentOff: true });
  Object.assign(outfield[1], { x: -3, z: 0 });
  Object.assign(match.ball, { owner: opponent.id, x: 0, z: 0, vx: 0, vz: 0 });
  match.controlled = outfield[0].id; match.updateControlledPlayer();
  assert.equal(match.controlled, outfield[1].id);
  match.controlled = -1; match.step({}, STEP);
  assert.equal(match.controlled, -1);
});
