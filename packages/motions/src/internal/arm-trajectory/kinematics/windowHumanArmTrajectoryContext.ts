import type { IContext as IHumanArmTrajectoryModelContext } from "../human-arm-trajectory-model/IContext";
import type { ISite as IHumanArmTrajectoryModelSite } from "../human-arm-trajectory-model/ISite";
import type { Segment as HumanArmTrajectoryModelSegment } from "../human-arm-trajectory-model/Segment";

/**
 * Project prepared waypoint geometry and pair allowances onto a window of
 * the same physical frames. The last fixed waypoint may read the return
 * arm instead of the rest arm. A window that changes that reference at any
 * waypoint needs a fresh reading.
 * Parameter context: The original trajectory's prepared context.
 * Parameter frames: The window's waypoint indices in that context, in order.
 * Parameter still: Whether the window omits speeds and sweeps.
 * Returns: The same geometry on the selected clock, if its references agree.
 */
export function windowHumanArmTrajectoryContext(
  context: IHumanArmTrajectoryModelContext,
  frames: readonly number[],
  still: boolean,
  fixedTail: boolean = false,
): IHumanArmTrajectoryModelContext | undefined {
  const last: number = frames.length - 1;
  // A window ending on the context's fixed last waypoint stays fixed there,
  // whatever holds there.
  const open: boolean =
    !still &&
    !fixedTail &&
    last > 0 &&
    (context.open || frames[last] !== context.n - 1) &&
    context.sites.every(
      (sites: readonly (IHumanArmTrajectoryModelSite | undefined)[]): boolean =>
        sites[frames[last]!] !== undefined,
    );
  const back: number = context.open ? -1 : context.n - 1;
  if (
    !fixedTail && frames.some(
      (source: number, k: number): boolean =>
        (source === back) !== (k === last && !open),
    )
  )
    return undefined;

  /**
   * Read the same waypoint fields in the window's order.
   */
  function rows<T>(fields: readonly (readonly T[])[]): T[][] {
    return fields.map((field: readonly T[]): T[] =>
      frames.map((source: number): T => field[source]!),
    );
  }

  return {
    ...context,
    n: frames.length,
    still,
    open,
    times: frames.map((source: number): number => context.times[source]!),
    frames: rows(context.frames),
    sites: rows(context.sites),
    normals: rows(context.normals),
    touched: rows(context.touched),
    siteHeights: rows(context.siteHeights),
    reachable: rows(context.reachable),
    allowed: (a: number, k: number, probe: number, shape: number): number =>
      context.allowed(a, frames[k]!, probe, shape),
    between: (a: number, k: number, probe: number, shape: number): number =>
      context.between(a, frames[k]!, probe, shape),
    grasped: (
      a: number,
      k: number,
      own: HumanArmTrajectoryModelSegment,
      other: HumanArmTrajectoryModelSegment,
      shape: number,
    ): number | undefined =>
      context.grasped(a, frames[k]!, own, other, shape),
    inside: (a: number, k: number, at: number, shape: number): number =>
      context.inside(a, frames[k]!, at, shape),
    lying: (a: number, k: number, own: HumanArmTrajectoryModelSegment, bone: string): boolean =>
      context.lying(a, frames[k]!, own, bone),
    rested: (a: number, k: number, probe: number, bone: string): boolean =>
      context.rested(a, frames[k]!, probe, bone),
  };
}
