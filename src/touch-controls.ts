import type { ActionName, Position, RestartType, TouchMode } from './contracts.js';
import type { Controls } from './controls.js';

export function useTouchControls(mode: TouchMode, coarse: boolean, touchPoints: number, width: number): boolean {
  return mode === 'on' || mode === 'auto' && (coarse || touchPoints > 0 && width <= 1024);
}

export function stickVector(dx: number, dy: number, radius: number): Position {
  if (radius <= 0) return { x: 0, z: 0 };
  const magnitude = Math.hypot(dx, dy), deadZone = radius * 0.14;
  if (magnitude <= deadZone) return { x: 0, z: 0 };
  const strength = Math.min(1, (magnitude - deadZone) / (radius - deadZone));
  return { x: dx / magnitude * strength, z: dy / magnitude * strength };
}

export function touchActionLabels(hasBall: boolean, restart: RestartType | null = null): Record<'pass' | 'shoot' | 'through' | 'lob', string> {
  if (restart) return {
    pass: restart === 'penalty' ? '—' : 'Pass', shoot: restart === 'throwIn' ? '—' : 'Schuss', through: '—', lob: '—'
  };
  return hasBall
    ? { pass: 'Pass', shoot: 'Schuss', through: 'Steil', lob: 'Flanke' }
    : { pass: 'Stellen', shoot: 'Erobern', through: 'Torwart', lob: 'Grätsche' };
}

export class TouchControls {
  private stick: HTMLElement;
  private knob: HTMLElement;
  private stickPointer: number | null = null;
  private buttons = new Map<number, { element: HTMLButtonElement; action: ActionName }>();
  constructor(root: HTMLElement, private controls: Controls) {
    const stick = root.querySelector<HTMLElement>('#touch-stick'), knob = root.querySelector<HTMLElement>('.stick-knob');
    if (!stick || !knob) throw new Error('Touch-Stick fehlt');
    this.stick = stick; this.knob = knob;
    stick.addEventListener('pointerdown', e => {
      if (!controls.enabled || this.stickPointer !== null || e.button !== 0) return;
      e.preventDefault(); this.stickPointer = e.pointerId; stick.setPointerCapture(e.pointerId); this.moveStick(e);
    });
    stick.addEventListener('pointermove', e => {
      if (e.pointerId === this.stickPointer) { e.preventDefault(); this.moveStick(e); }
    });
    const endStick = (e: PointerEvent): void => {
      if (e.pointerId === this.stickPointer) this.releaseStick();
    };
    stick.addEventListener('pointerup', endStick);
    stick.addEventListener('pointercancel', endStick);
    stick.addEventListener('lostpointercapture', endStick);
    root.querySelectorAll<HTMLButtonElement>('[data-touch]').forEach(button => {
      const action = button.dataset.touch as ActionName;
      button.addEventListener('pointerdown', e => {
        if (!controls.enabled || e.button !== 0 || [...this.buttons.values()].some(b => b.action === action)) return;
        e.preventDefault(); button.setPointerCapture(e.pointerId);
        this.buttons.set(e.pointerId, { element: button, action });
        button.classList.add('pressed'); controls.setTouchAction(action, true);
        if (action === 'sprint') this.updateSprintButton(button);
      });
      button.addEventListener('pointerup', e => this.releaseButton(e.pointerId, false));
      button.addEventListener('pointercancel', e => this.releaseButton(e.pointerId, true));
      button.addEventListener('lostpointercapture', e => this.releaseButton(e.pointerId, true));
      // Assistive technology and keyboard activation produce a click without a pointer.
      button.addEventListener('click', e => {
        if (e.detail !== 0 || !controls.enabled) return;
        controls.setTouchAction(action, true); controls.setTouchAction(action, false);
        if (action === 'sprint') this.updateSprintButton(button);
      });
    });
  }
  private updateSprintButton(button: HTMLButtonElement): void {
    button.classList.toggle('latched', this.controls.touchSprintEnabled);
    button.setAttribute('aria-pressed', String(this.controls.touchSprintEnabled));
  }
  private moveStick(e: PointerEvent): void {
    const rect = this.stick.getBoundingClientRect(), radius = Math.min(rect.width, rect.height) * 0.38;
    const vector = stickVector(e.clientX - rect.left - rect.width / 2, e.clientY - rect.top - rect.height / 2, radius);
    this.controls.setTouchMove(vector.x, vector.z);
    this.knob.style.transform = `translate(${vector.x * radius * 0.72}px, ${vector.z * radius * 0.72}px)`;
    this.stick.classList.add('pressed');
  }
  private releaseStick(): void {
    const id = this.stickPointer; this.stickPointer = null;
    if (id !== null && this.stick.hasPointerCapture(id)) this.stick.releasePointerCapture(id);
    this.controls.setTouchMove(0, 0); this.knob.style.transform = ''; this.stick.classList.remove('pressed');
  }
  private releaseButton(id: number, cancelled: boolean): void {
    const button = this.buttons.get(id);
    if (!button) return;
    this.buttons.delete(id);
    if (button.element.hasPointerCapture(id)) button.element.releasePointerCapture(id);
    button.element.classList.remove('pressed'); this.controls.setTouchAction(button.action, false, cancelled);
  }
  reset(): void {
    this.releaseStick();
    for (const id of [...this.buttons.keys()]) this.releaseButton(id, true);
    this.controls.resetTouch();
    const sprint = this.stick.parentElement?.querySelector<HTMLButtonElement>('[data-touch=sprint]');
    if (sprint) this.updateSprintButton(sprint);
  }
  showContext(hasBall: boolean, restart: RestartType | null): void {
    const labels = touchActionLabels(hasBall, restart);
    for (const action of ['pass', 'shoot', 'through', 'lob'] as const) {
      const button = this.stick.parentElement?.querySelector<HTMLButtonElement>(`[data-touch="${action}"]`);
      if (!button) continue;
      if (!button.classList.contains('pressed')) button.textContent = labels[action];
      button.setAttribute('aria-label', labels[action] === '—' ? `${action} während dieses Standards nicht verfügbar` : labels[action]);
      button.disabled = !!restart && labels[action] === '—';
    }
  }
}
