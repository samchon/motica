/**
 * A tapering end's closure: an elliptic quadrant from the last held section's
 * value to zero at the end, which it leaves square to the axis, continuing
 * the taper of the last two held sections.
 *
 * The quadrant `v(s) = a sqrt(1 - t^2)`, `t = (s - end + l) / l`, meets the
 * last held value at its share with the slope of the secant from the one
 * before. Its slope there ranges from level, the ellipsoidal end of
 * `HUMAN_MOUTH_ROUNDED_END` (`l = end - s1`), to a square root's
 * `-v1 / (2 (end - s1))` as `l` grows; a rising taper takes the level end and
 * a steeper one stops just short of the square root. Joined level where the
 * sections still narrow, an end stops their taper and then drops, a rim round
 * the end (Own: the quadrant and its match).
 *
 * @param previous The held section before the last, `(share, value)`.
 * @param last The last held section, `(share, value)`, its value at least zero.
 * @param end The end's share, past the last held section.
 * @returns The closure's value at a share from the last held section's to the
 *   end.
 */
export function humanMouthTaperedEnd(
  previous: readonly [number, number],
  last: readonly [number, number],
  end: number,
): (share: number) => number {
  const [s0, v0] = previous;
  const [s1, v1] = last;
  const span: number = end - s1;
  if (!(s1 > s0) || !(span > 0))
    throw new Error("a tapered end needs two held sections before its end");
  if (!(v1 >= 0)) throw new Error("a tapered end closes a value of at least zero");
  if (v1 === 0) return (): number => 0;
  // The slope as a share of the square root's, 0 level, 1/2 the square root.
  const slope: number = (v1 - v0) / (s1 - s0);
  const q: number = Math.min(STEEPEST, Math.max(0, (-slope * span) / v1));
  const e: number = (1 - 2 * q) / (1 - q);
  const length: number = span / e;
  const t1: number = 1 - e;
  const a: number = v1 / Math.sqrt(1 - t1 * t1);
  return (share: number): number => {
    const t: number = (share - end + length) / length;
    return a * Math.sqrt(Math.max(0, 1 - t * t));
  };
}

/** Steepest matched slope, a share short of the square root's half. */
const STEEPEST: number = 0.45;
