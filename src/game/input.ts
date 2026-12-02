/**
 * Unified input: keyboard, on-screen touch buttons (wired from the UI) and
 * gamepad. Exposes a per-frame polled state plus edge-triggered actions.
 */

export type VirtualKey = 'left' | 'right' | 'accel' | 'brake' | 'boost';

interface KeyMap {
  [code: string]: VirtualKey;
}

const KEY_MAP: KeyMap = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'accel',
  KeyW: 'accel',
  ArrowDown: 'brake',
  KeyS: 'brake',
  ShiftLeft: 'boost',
  ShiftRight: 'boost',
  KeyX: 'boost',
};

const PREVENT = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Space',
]);

const INTERACTIVE_SELECTOR =
  'button, a[href], input, select, textarea, [contenteditable="true"], [role="button"]';

function isInteractiveTarget(target: EventTarget | null): boolean {
  const element = target as (EventTarget & { closest?: (selector: string) => Element | null }) | null;
  return element?.closest?.(INTERACTIVE_SELECTOR) != null;
}

export interface InputHooks {
  onPause?: () => void;
  onRestart?: () => void;
  onConfirm?: () => void;
  onToggleMute?: () => void;
}

export interface PolledInput {
  steer: number; // -1..1
  accel: boolean;
  brake: boolean;
  boost: boolean;
}

export class Input {
  private keys = new Set<string>();
  private virtual: Record<VirtualKey, boolean> = {
    left: false,
    right: false,
    accel: false,
    brake: false,
    boost: false,
  };
  /** Auto-throttle when the primary control scheme is touch. */
  public touchMode = false;

  private hooks: InputHooks = {};
  private padPauseWas = false;
  private padConfirmWas = false;

  attach(hooks: InputHooks): void {
    this.hooks = hooks;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  detach(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.keys.clear();
    this.clearVirtuals();
    this.padPauseWas = false;
    this.padConfirmWas = false;
  }

  setVirtual(key: VirtualKey, down: boolean): void {
    this.virtual[key] = down;
  }

  clearVirtuals(): void {
    for (const k of Object.keys(this.virtual) as VirtualKey[]) this.virtual[k] = false;
  }

  private onBlur = (): void => {
    this.keys.clear();
    this.clearVirtuals();
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    // Preserve native Enter/Space activation and arrow-key scrolling on UI
    // controls. Escape/P remain available as an explicit pause/resume shortcut.
    if (isInteractiveTarget(e.target) && e.code !== 'Escape' && e.code !== 'KeyP') return;
    if (PREVENT.has(e.code)) e.preventDefault();
    const mapped = KEY_MAP[e.code];
    if (mapped) this.keys.add(e.code);
    if (e.repeat) return;
    if (e.code === 'Escape' || e.code === 'KeyP') this.hooks.onPause?.();
    if (e.code === 'KeyR') this.hooks.onRestart?.();
    if (e.code === 'Enter' || e.code === 'Space') this.hooks.onConfirm?.();
    if (e.code === 'KeyM') this.hooks.onToggleMute?.();
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    if (KEY_MAP[e.code]) this.keys.delete(e.code);
  };

  private isDown(action: VirtualKey): boolean {
    for (const [code, mapped] of Object.entries(KEY_MAP)) {
      if (mapped === action && this.keys.has(code)) return true;
    }
    return false;
  }

  /** Merge keyboard + touch + gamepad into one state. Call once per frame. */
  poll(): PolledInput {
    let steer = 0;
    let accel = false;
    let brake = false;
    let boost = false;

    if (this.isDown('left') || this.virtual.left) steer -= 1;
    if (this.isDown('right') || this.virtual.right) steer += 1;
    accel = this.isDown('accel') || this.virtual.accel;
    brake = this.isDown('brake') || this.virtual.brake;
    boost = this.isDown('boost') || this.virtual.boost;

    // Gamepad. Aggregate buttons across pads so a second idle controller
    // cannot retrigger an edge started by the first one.
    let padPause = false;
    let padConfirm = false;
    if (typeof navigator !== 'undefined' && navigator.getGamepads) {
      const pads = navigator.getGamepads();
      for (const pad of pads) {
        if (!pad) continue;
        const ax = pad.axes[0] ?? 0;
        if (Math.abs(ax) > 0.16) steer += ax;
        if (pad.buttons[14]?.pressed) steer -= 1; // d-pad left
        if (pad.buttons[15]?.pressed) steer += 1; // d-pad right
        if (pad.buttons[7]?.pressed || pad.buttons[0]?.pressed) accel = true; // RT / A
        if (pad.buttons[6]?.pressed) brake = true; // LT
        if (pad.buttons[1]?.pressed || pad.buttons[2]?.pressed) boost = true; // B / X
        padConfirm ||= pad.buttons[0]?.pressed ?? false; // A
        padPause ||= pad.buttons[9]?.pressed ?? false; // Start
      }
    }
    if (padPause && !this.padPauseWas) this.hooks.onPause?.();
    if (padConfirm && !this.padConfirmWas) this.hooks.onConfirm?.();
    this.padPauseWas = padPause;
    this.padConfirmWas = padConfirm;

    // Touch devices auto-accelerate — arcade style
    if (this.touchMode) accel = true;

    return {
      steer: Math.max(-1, Math.min(1, steer)),
      accel,
      brake,
      boost,
    };
  }
}
