import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../src/simulation.js';
import type { OpponentProfile } from '../src/contracts.js';

function profileScenario(profile: OpponentProfile, ownerTeam: 0 | 1): Match {
  const match = new Match({ size: 7, opponentProfile: profile });
  const owner = match.active(ownerTeam).find(player => !player.keeper)!;
  Object.assign(owner, { x: ownerTeam === 1 ? 5 : 0, z: 0, vx: 0, vz: 0, hold: 0.6, decision: 0 });
  Object.assign(match.ball, { owner: owner.id, x: owner.x + 0.6, z: 0, y: 0.22, vx: 0, vz: 0 });
  for (const player of match.active(1 - ownerTeam).filter(player => !player.keeper)) {
    Object.assign(player, { x: owner.x + (ownerTeam === 1 ? 3.5 : 12), z: 0 });
  }
  for (const player of match.active(ownerTeam).filter(player => !player.keeper && player.id !== owner.id)) {
    Object.assign(player, { x: owner.x + (ownerTeam === 1 ? 10 : -10), baseX: owner.x + (ownerTeam === 1 ? 10 : -10), z: player.index * 3 });
  }
  return match;
}

test('Drei Gegnerprofile zeigen in zehn identischen Szenarien verschiedene Grundzüge', () => {
  for (let trial = 0; trial < 10; trial++) {
    const pressing = profileScenario('pressing', 0);
    const pressingRoles = [...pressing.teamTargets(1).values()].filter(target => target.pressing);
    assert.equal(pressingRoles.length, 2);

    const counter = profileScenario('counter', 1);
    const counterTargets = counter.teamTargets(1);
    assert.ok(counter.active(1).filter(player => !player.keeper && player.id !== counter.ball.owner)
      .some(player => counterTargets.get(player.id)?.sprint && counterTargets.get(player.id)!.x < player.x));

    const possession = profileScenario('possession', 1);
    const holder = possession.player(possession.ball.owner)!;
    possession.controlled = -1;
    possession.aiIntent(holder);
    assert.equal(possession.stats[1].passes, 1, `sicherer Frühpass im Szenario ${trial + 1}`);
  }
});

test('Gegnerprofile ändern keine Tempolimits der Simulation', () => {
  const profiles: OpponentProfile[] = ['pressing', 'counter', 'possession'];
  const outcomes = profiles.map(profile => {
    const match = new Match({ size: 7, opponentProfile: profile }), player = match.players[0];
    match.movePlayer(player, { x: 1, z: 0, sprint: true }, 1 / 60);
    return [player.x, player.z, player.stamina, Math.hypot(player.vx, player.vz)];
  });
  assert.deepEqual(outcomes[1], outcomes[0]);
  assert.deepEqual(outcomes[2], outcomes[0]);
  assert.ok(outcomes[0][3]! <= 4.9 * 1.48);
});
