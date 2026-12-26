import { InputAction } from '../models';

const KEYS: Record<string, InputAction> = {
  arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down', arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right',
  escape: 'back', p: 'pause',
};

export const keyToAction = (key: string): InputAction | undefined => KEYS[key.toLowerCase()];

/** Standard-mapping gamepad buttons. */
export const PAD_BUTTONS: ReadonlyArray<readonly [button: number, action: InputAction]> = [
  [12, 'up'], [13, 'down'], [14, 'left'], [15, 'right'], [0, 'confirm'], [1, 'back'], [9, 'pause'],
];

export function padActions(pad: { buttons: ReadonlyArray<{ pressed: boolean }>; axes: ReadonlyArray<number> }): Set<InputAction> {
  const active = new Set<InputAction>(PAD_BUTTONS.filter(([i]) => pad.buttons[i]?.pressed).map(([, action]) => action));
  const [x = 0, y = 0] = pad.axes;
  if (x < -0.5) active.add('left');
  if (x > 0.5) active.add('right');
  if (y < -0.5) active.add('up');
  if (y > 0.5) active.add('down');
  return active;
}
