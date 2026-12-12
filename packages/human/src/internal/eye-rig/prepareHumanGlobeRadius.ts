/**
 * Prepare the radius of a globe along a direction from its centre.
 *
 * The globe is lofted about its gaze axis, local +X, so its surface is the
 * revolution of the meridian its rings trace in `(x, sqrt(y^2 + z^2))`; a ray
 * from the centre meets that meridian once, the globe being star-shaped about
 * its centre. The meridian's points are the distinct rings, ordered by their
 * angle from the axis, and a direction's radius is where its ray crosses the
 * segment spanning that angle.
 *
 * @param positions The globe's vertices about its centre, local frame, metres.
 * @returns The radius, metres, along the direction `(x, y, z)` of any length
 *   in the globe's local frame.
 */
export function prepareHumanGlobeRadius(
  positions: ArrayLike<number>,
): (x: number, y: number, z: number) => number {
  const rings: Map<string, [number, number]> = new Map();
  for (let v: number = 0; v < positions.length; v += 3) {
    const x: number = positions[v]!;
    const rho: number = Math.hypot(positions[v + 1]!, positions[v + 2]!);
    rings.set(`${Math.round(x * 1e8)},${Math.round(rho * 1e8)}`, [x, rho]);
  }
  const meridian: [number, number, number][] = [...rings.values()]
    .map(([x, rho]: [number, number]): [number, number, number] => [
      Math.atan2(rho, x),
      x,
      rho,
    ])
    .sort((a, b): number => a[0] - b[0]);
  if (meridian.length < 2)
    throw new Error("prepareHumanGlobeRadius: the globe has fewer than two rings");
  const angles: Float64Array = Float64Array.from(meridian, (p) => p[0]);
  return (x: number, y: number, z: number): number => {
    const rho: number = Math.hypot(y, z);
    const length: number = Math.hypot(x, rho);
    const a: number = Math.atan2(rho, x);
    // The segment whose end angles bracket `a`, clamped to the meridian.
    let lo: number = 0;
    let hi: number = angles.length - 1;
    if (a <= angles[0]!) hi = 1;
    else if (a >= angles[hi]!) lo = hi - 1;
    else
      while (hi - lo > 1) {
        const mid: number = (lo + hi) >> 1;
        if (angles[mid]! <= a) lo = mid;
        else hi = mid;
      }
    const [, x0, r0] = meridian[lo]!;
    const [, x1, r1] = meridian[hi]!;
    // The ray t (ux, ur) meets p0 + s (p1 - p0): solve the 2x2 system.
    const ux: number = x / length;
    const ur: number = rho / length;
    const dx: number = x1 - x0;
    const dr: number = r1 - r0;
    const det: number = ux * -dr - ur * -dx;
    return Math.abs(det) < 1e-18
      ? Math.hypot(x0, r0)
      : (x0 * -dr - r0 * -dx) / det;
  };
}
