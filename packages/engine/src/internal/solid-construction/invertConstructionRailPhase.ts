/**
 * Find the band clock in [0, turn) whose rail phase stands at the target's
 * position within one signed turn.
 *
 * Port bands and split edges both admit `phase(c) - phase(0)` as monotone
 * through exactly one turn in the direction of `sense`, so bisection on the
 * reduced goal converges. Equal distances keep the lower clock, and an upper
 * clock that lands on the seam wraps to zero. The two callers shared this
 * arithmetic token for token before it moved here; rail geometry, admission
 * and failure reasons stay with them.
 */
export function invertConstructionRailPhase(
  phase: (clock: number) => number,
  sense: number,
  turn: number,
  target: number,
): number {
  const base: number = phase(0);
  const x: number = sense * (target - base);
  const goal: number = base + sense * (x - turn * Math.floor(x / turn));
  let lo: number = 0;
  let hi: number = turn;
  for (let step: number = 0; step < 200; ++step) {
    const mid: number = (lo + hi) / 2;
    if (mid === lo || mid === hi) break;
    if (sense * (phase(mid) - goal) < 0) lo = mid;
    else hi = mid;
  }
  return Math.abs(sense * (phase(lo) - goal)) <=
    Math.abs(sense * (phase(hi) - goal))
    ? lo
    : hi % turn;
}
