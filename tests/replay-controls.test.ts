import test from 'node:test';
import assert from 'node:assert/strict';
import { bindReplaySkipButton, isReplaySkipKey, replayGamepadSkip } from '../src/replay-controls.js';

test('Torwiederholung lässt sich mit Tastatur, Gamepad und Touch-Schaltfläche überspringen', () => {
  assert.equal(isReplaySkipKey('Escape'), true);
  assert.equal(isReplaySkipKey('Enter'), true);
  assert.equal(isReplaySkipKey('Space'), true);
  assert.equal(isReplaySkipKey('KeyQ'), false);
  assert.equal(replayGamepadSkip(true, false), true);
  assert.equal(replayGamepadSkip(true, true), false);
  assert.equal(replayGamepadSkip(false, true), false);
  let click: (() => void) | undefined, skipped = 0;
  bindReplaySkipButton({ addEventListener: (type, listener) => { assert.equal(type, 'click'); click = listener; } }, () => { skipped++; });
  click?.();
  assert.equal(skipped, 1);
});
