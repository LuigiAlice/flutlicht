export interface ReplaySkipButton {
  addEventListener(type: 'click', listener: () => void): void;
}

export function isReplaySkipKey(code: string): boolean {
  return code === 'Escape' || code === 'Enter' || code === 'Space';
}

export function replayGamepadSkip(pressed: boolean, wasPressed: boolean): boolean {
  return pressed && !wasPressed;
}

export function bindReplaySkipButton(button: ReplaySkipButton, skip: () => void): void {
  button.addEventListener('click', skip);
}
