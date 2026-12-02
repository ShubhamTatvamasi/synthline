import assert from 'node:assert/strict';
import test from 'node:test';

import { Input } from '../src/game/input';

interface MockPad {
  axes: number[];
  buttons: Array<{ pressed: boolean }>;
}

interface BrowserMock {
  listeners: Map<string, (event: KeyboardEvent) => void>;
}

function mockBrowser(pads: MockPad[] = []): BrowserMock {
  const listeners = new Map<string, (event: KeyboardEvent) => void>();
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      addEventListener(type: string, listener: (event: KeyboardEvent) => void) {
        listeners.set(type, listener);
      },
      removeEventListener(type: string) {
        listeners.delete(type);
      },
    },
  });
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { getGamepads: () => pads },
  });
  return { listeners };
}

function makePad(): MockPad {
  return {
    axes: [0],
    buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
  };
}

function keyEvent(
  code: string,
  target: EventTarget | null = null,
): KeyboardEvent {
  return {
    code,
    target,
    repeat: false,
    defaultPrevented: false,
    preventDefault() {
      (this as { defaultPrevented: boolean }).defaultPrevented = true;
    },
  } as unknown as KeyboardEvent;
}

test('gamepad Start and A are edge-triggered, including across multiple pads', () => {
  const first = makePad();
  const second = makePad();
  mockBrowser([first, second]);
  const input = new Input();
  let pauses = 0;
  let confirms = 0;
  input.attach({
    onPause: () => pauses++,
    onConfirm: () => confirms++,
  });

  first.buttons[9].pressed = true;
  first.buttons[0].pressed = true;
  assert.equal(input.poll().accel, true);
  input.poll();
  assert.equal(pauses, 1);
  assert.equal(confirms, 1);

  first.buttons[9].pressed = false;
  first.buttons[0].pressed = false;
  input.poll();
  second.buttons[9].pressed = true;
  input.poll();
  assert.equal(pauses, 2);

  // The other idle pad must not overwrite the held button's edge state.
  input.poll();
  assert.equal(pauses, 2);
});

test('virtual controls merge with touch auto-throttle', () => {
  mockBrowser();
  const input = new Input();
  input.touchMode = true;
  input.setVirtual('left', true);
  input.setVirtual('boost', true);

  const state = input.poll();
  assert.equal(state.steer, -1);
  assert.equal(state.accel, true);
  assert.equal(state.boost, true);

  input.clearVirtuals();
  assert.equal(input.poll().steer, 0);
  assert.equal(input.poll().boost, false);
});

test('releasing one keyboard alias keeps another held alias active', () => {
  const { listeners } = mockBrowser();
  const input = new Input();
  input.attach({});

  listeners.get('keydown')?.(keyEvent('ArrowLeft'));
  listeners.get('keydown')?.(keyEvent('KeyA'));
  assert.equal(input.poll().steer, -1);

  listeners.get('keyup')?.(keyEvent('ArrowLeft'));
  assert.equal(input.poll().steer, -1);
  listeners.get('keyup')?.(keyEvent('KeyA'));
  assert.equal(input.poll().steer, 0);
});

test('focused controls keep native keyboard behavior', () => {
  const { listeners } = mockBrowser();
  const input = new Input();
  let confirms = 0;
  let pauses = 0;
  input.attach({
    onConfirm: () => confirms++,
    onPause: () => pauses++,
  });

  const button = {
    closest: () => ({}),
  } as unknown as EventTarget;
  const enter = keyEvent('Enter', button);
  listeners.get('keydown')?.(enter);
  assert.equal(confirms, 0);
  assert.equal(enter.defaultPrevented, false);

  const arrow = keyEvent('ArrowDown', button);
  listeners.get('keydown')?.(arrow);
  assert.equal(arrow.defaultPrevented, false);
  assert.equal(input.poll().brake, false);

  listeners.get('keydown')?.(keyEvent('Escape', button));
  assert.equal(pauses, 1);

  const space = keyEvent('Space');
  listeners.get('keydown')?.(space);
  assert.equal(confirms, 1);
  assert.equal(space.defaultPrevented, true);
});
