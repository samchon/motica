import type { IHumanLidRig } from "./IHumanLidRig";
import type { IHumanLidSample } from "./IHumanLidSample";
import type { IHumanLidShift } from "./IHumanLidShift";
import { closeHumanLidMargins } from "./closeHumanLidMargins";

/**
 * Project the two margins onto their contact constraint in each lateral column.
 *
 * Müller et al., "Position Based Dynamics" (2006), §3.3, constraint
 * projection. For the vertical opening C = upper - lower, the gradients are
 * +1 and -1. Equal inverse masses therefore move the margins by -C/2 and
 * C/2 when they cross. At closure the constraint is bilateral. The correction
 * is a translation of each column's lid band, so interior samples cannot
 * pass its edge. Restore the depth on the anterior globe by ray bisection,
 * keeping the corrected height, lateral coordinate and radial clearance.
 *
 * @param side The globe's sampling width, clearance and margin share.
 * @param upper The minimum upper-lid weight on its margin.
 * @param lower The minimum lower-lid weight on its margin.
 * @param samples Lid samples in head axes about the eye centre, changed in place.
 * @param radius The rotated globe's radius along a ray from its centre.
 * @param closure Signed differential turn as a fraction of contact.
 * @param pitch Common downward pitch of the two helpers in radians.
 * @param carried Active facial displacements at the outer boundary.
 */
export function projectHumanLidMargins(
  side: IHumanLidRig.ISide,
  upper: number,
  lower: number,
  samples: ReadonlyMap<number, IHumanLidSample>,
  radius: (x: number, y: number, z: number) => number,
  closure: number,
  pitch: number,
  carried: ReadonlyMap<number, IHumanLidShift>,
): void {
  if (side.surface !== undefined) {
    side.surface.project(samples, radius, closure, pitch, carried);
    return;
  }
  const closed: boolean = closure === 1;
  // The posed edges use the same globe-scaled sampling as the rest rig.
  const columns: Map<number, [number, number]> = new Map();
  for (const sample of samples.values()) {
    const [x, y, z] = sample.point;
    if (x <= 0 || sample.gap > side.marginGap) continue;
    const column: number = Math.round(z / side.columnWidth);
    const pair: [number, number] = columns.get(column) ?? [Infinity, -Infinity];
    if (sample.upper > sample.lower && sample.upper >= upper)
      pair[0] = Math.min(pair[0], y);
    if (sample.lower > sample.upper && sample.lower >= lower)
      pair[1] = Math.max(pair[1], y);
    columns.set(column, pair);
  }
  const seam: Map<number, [number, number]> | undefined =
    closed && side.margins !== undefined
      ? closeHumanLidMargins(side.margins, samples)
      : undefined;
  for (const [v, sample] of samples) {
    const [x, y, lateral] = sample.point;
    if (x <= 0) continue;
    const contact: [number, number] | undefined = seam?.get(v);
    let height: number = y;
    let z: number = lateral;
    if (contact !== undefined) [height, z] = contact;
    else {
      if (sample.upper === sample.lower) continue;
      const pair: [number, number] | undefined = columns.get(Math.round(z / side.columnWidth));
      if (pair === undefined || pair[0] === Infinity || pair[1] === -Infinity) continue;
      const opening: number = pair[0] - pair[1];
      if (!closed && opening >= 0) continue;
      const share: number = sample.upper > sample.lower
        ? -Math.min(1, sample.upper / upper)
        : Math.min(1, sample.lower / lower);
      height += (opening / 2) * share * sample.conform;
    }
    if (height === y && z === lateral) continue;
    const distance: number = Math.hypot(x, y, lateral);
    const clearance: number = distance - radius(x, y, lateral);
    let lo: number = 0;
    let hi: number = distance + Math.abs(height - y);
    // The anterior intersection exists only inside the projected limb.
    if (Math.hypot(height, z) > radius(0, height, z) + clearance) continue;
    while (Math.hypot(hi, height, z) < radius(hi, height, z) + clearance) hi *= 2;
    // Bisect to a picometre, below the material-coordinate precision.
    while (hi - lo > 1e-12) {
      const mid: number = (lo + hi) / 2;
      if (Math.hypot(mid, height, z) < radius(mid, height, z) + clearance) lo = mid;
      else hi = mid;
    }
    sample.point[0] = hi;
    sample.point[1] = height;
    sample.point[2] = z;
  }
}
