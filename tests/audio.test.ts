import assert from 'node:assert/strict';
import test from 'node:test';

import { AudioSys } from '../src/game/audio';

interface SchedulerInternals {
  ctx: { currentTime: number } | null;
  nextNoteTime: number;
  step: number;
  scheduleMusic(): void;
}

test('music scheduling realigns after a long timer stall', () => {
  const audio = new AudioSys();
  audio.musicOn = false; // Advance timing without constructing audio nodes.
  const scheduler = audio as unknown as SchedulerInternals;
  scheduler.ctx = { currentTime: 10 };
  scheduler.nextNoteTime = 0;
  scheduler.step = 0;

  scheduler.scheduleMusic();

  assert.equal(scheduler.step, 79);
  assert.ok(scheduler.nextNoteTime >= 10.12);
  assert.ok(scheduler.nextNoteTime < 10.25);
});

test('music scheduling keeps its ordinary look-ahead window', () => {
  const audio = new AudioSys();
  audio.musicOn = false;
  const scheduler = audio as unknown as SchedulerInternals;
  scheduler.ctx = { currentTime: 10 };
  scheduler.nextNoteTime = 10.08;
  scheduler.step = 12;

  scheduler.scheduleMusic();

  assert.equal(scheduler.step, 13);
  assert.ok(scheduler.nextNoteTime > 10.2);
});
