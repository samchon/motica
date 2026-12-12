/**
 * Choose the in-between angles of a pose-driven sparse displacement so that
 * linear interpolation between neighbouring samples stays within `tolerance`
 * of the displacement itself.
 *
 * Own: starting from both ends, an interval is accepted when the displacement
 * at its quarter points and midpoint differs from the linear interpolation of
 * its ends by at most `tolerance` at every vertex, a missing vertex counting
 * as zero; otherwise its midpoint is kept and both halves are checked, their
 * midpoints being the interval's quarter points. Checking three interior
 * points instead of the midpoint alone catches a displacement that bends
 * twice within an interval, as contact's onset does. Splitting stops at
 * `limit` kept samples.
 *
 * @param sample The displacement at an angle: the moved vertices in
 *   increasing order and their displacements `[x, y, z, ...]`.
 * @returns The kept samples by increasing angle, both ends included.
 */
export function bakeImplicitInBetweens(input: {
  from: number;
  to: number;
  tolerance: number;
  limit: number;
  sample: (angle: number) => { vertices: Int32Array; shifts: Float64Array };
}): { angle: number; vertices: Int32Array; shifts: Float64Array }[] {
  const { from, to, tolerance, limit } = input;
  if (!(to > from))
    throw new Error("In-betweens need an increasing angle range.");
  function sample(angle: number): ISample {
    return { angle, ...input.sample(angle) };
  }
  const first: ISample = sample(from);
  const last: ISample = sample(to);
  const kept: ISample[] = [first, last];
  const pending: [ISample, ISample, ISample][] = [];
  if (limit > 2) pending.push([first, sample((from + to) / 2), last]);
  while (pending.length > 0 && kept.length < limit) {
    const [low, middle, high] = pending.shift()!;
    const left: ISample = sample((low.angle + middle.angle) / 2);
    const right: ISample = sample((middle.angle + high.angle) / 2);
    const worst: number = Math.max(
      deviation(low, high, 0.25, left),
      deviation(low, high, 0.5, middle),
      deviation(low, high, 0.75, right),
    );
    if (worst <= tolerance) continue;
    kept.push(middle);
    pending.push([low, left, middle], [middle, right, high]);
  }
  return kept.sort((a: ISample, b: ISample): number => a.angle - b.angle);
}

interface ISample {
  angle: number;
  vertices: Int32Array;
  shifts: Float64Array;
}

/** Largest distance between a sample and its ends' interpolation at `share`. */
function deviation(
  low: ISample,
  high: ISample,
  share: number,
  inner: ISample,
): number {
  const sum: Map<number, number[]> = new Map();
  for (const [source, weight] of [
    [low, 1 - share],
    [high, share],
    [inner, -1],
  ] as const)
    source.vertices.forEach((v: number, at: number): void => {
      const entry: number[] = sum.get(v) ?? [0, 0, 0];
      for (let k: number = 0; k < 3; ++k)
        entry[k] = entry[k]! + weight * source.shifts[3 * at + k]!;
      sum.set(v, entry);
    });
  let worst: number = 0;
  for (const entry of sum.values())
    worst = Math.max(worst, Math.hypot(entry[0]!, entry[1]!, entry[2]!));
  return worst;
}
