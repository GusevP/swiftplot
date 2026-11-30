import { userEvent } from 'vitest/browser';

export const said = (el: HTMLElement) =>
  [...el.querySelector('[aria-live]')!.children].map(e => e.textContent);
export const groupOf = (el: HTMLElement) => el.querySelector<HTMLElement>('[role=group]')!;
/** Presses keys as the user does, and whether the last one's default was prevented. */
export async function keys(...pressed: string[]) {
  let prevented = false;
  const seen = (e: KeyboardEvent) => void (prevented = e.defaultPrevented);
  document.addEventListener('keydown', seen);
  try {
    await userEvent.keyboard(pressed.join(''));
  } finally {
    document.removeEventListener('keydown', seen);
  }
  return prevented;
}
