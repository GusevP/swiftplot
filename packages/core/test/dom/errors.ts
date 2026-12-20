import { onTestFinished, vi } from 'vitest';

type Listener = (e: { message: string }) => void;
type Jsdom = { virtualConsole: { on(e: string, f: Listener): void; off(e: string, f: Listener): void } };

/** What reaches console.error, and what jsdom reports to its own virtual console, such as an unimplemented getContext. */
export function errors(dom = (globalThis as { jsdom?: Jsdom }).jsdom) {
  const seen: string[] = [];
  const spy = vi.spyOn(console, 'error').mockImplementation((...a) => void seen.push(String(a[0])));
  const heard: Listener = e => void seen.push(e.message);
  dom?.virtualConsole.on('jsdomError', heard);
  onTestFinished(() => {
    spy.mockRestore();
    dom?.virtualConsole.off('jsdomError', heard);
  });
  return seen;
}

/** CanvasRenderingContext2D as vitest-canvas-mock defines it, its colours with a getter as well as a setter. */
export class MockContext {
  get fillStyle(): unknown {
    return '';
  }
  set fillStyle(_: unknown) {}
  get strokeStyle(): unknown {
    return '';
  }
  set strokeStyle(_: unknown) {}
}

/** A 2D context that answers everything, as vitest-canvas-mock gives. */
export const contextMock = () => {
  // oxlint-disable-next-line typescript/no-explicit-any -- stands in for a whole context, as vitest-canvas-mock does
  const mock: any = new Proxy(function () {}, {
    get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : mock),
    apply: () => mock,
    construct: () => mock,
    set: () => true,
  });
  return mock;
};
