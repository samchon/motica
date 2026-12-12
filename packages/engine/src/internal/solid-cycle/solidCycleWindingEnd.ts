import type { ISolidCycleWindingEnd } from "./ISolidCycleWindingEnd";

/** Read a raw endpoint with its whole-period turn from the start. */
export function solidCycleWindingEnd(
  a: [number, number],
  raw: [number, number],
  period: number,
): ISolidCycleWindingEnd {
  const u: number = raw[0];
  const v: number = raw[1];
  return { u, v, turn: Math.round((a[1] - v) / period) };
}
