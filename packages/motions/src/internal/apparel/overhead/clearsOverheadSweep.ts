import { SWEEP_RESOLUTION } from "./clears-overhead-sweep/SWEEP_RESOLUTION";

/**
 * Certify the whole span of a signed-distance function by subdivision. A
 * signed distance changes by at most the distance its probe travels, and the
 * minimum of such distances inherits the same bound. The midpoint's remaining
 * margin therefore covers a whole subspan when it exceeds the maximum probe
 * travel from that midpoint to either end.
 * Parameter gap: The minimum signed distance along a uniform parameter.
 * Parameter travel: The largest change in probe position per unit parameter.
 * Parameter minimum: The required clearance, metres.
 * Returns: Whether all points of the span have the clearance.
 */
export function clearsOverheadSweep(
  gap: (ratio: number) => number,
  travel: number,
  minimum: number,
  onRefusal?: (ratio: number, measured: number) => void,
): boolean {
  function refuse(ratio: number, measured: number): false {
    onRefusal?.(ratio, measured);
    return false;
  }
  function check(start: number, end: number): boolean {
    const mid: number = (start + end) / 2;
    const measured: number = gap(mid);
    const margin: number = measured - minimum;
    const movement: number = (travel * (end - start)) / 2;
    if (margin >= movement) return true;
    // Subdivision can only certify a smaller bound at a distinct midpoint.
    if (!(margin >= 0 && movement > SWEEP_RESOLUTION && movement < travel && start < mid && mid < end))
      return refuse(mid, measured);
    return check(start, mid) && check(mid, end);
  }
  const first: number = gap(0);
  if (!(first >= minimum && travel >= 0))
    return refuse(0, first);
  const last: number = gap(1);
  if (!(last >= minimum)) return refuse(1, last);
  return check(0, 1);
}
