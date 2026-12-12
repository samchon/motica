import { CLIMB_STAIRS_BOUNDS_EDGE_MARGIN } from "./CLIMB_STAIRS_BOUNDS_EDGE_MARGIN";
import type { IClimbStairsPrintsRun } from "./IClimbStairsPrintsRun";

/**
 * Centre a fitting sole, or keep a longer one a margin off the riser it
 * faces and let it overhang the open nosing.
 *
 * Going up, the riser ahead rises from the tread's far edge, so the toe stops
 * a margin short of it and the heel hangs back over the nosing behind. Going
 * down, the riser behind rises from the tread's near edge, so the heel stands
 * a margin onto the tread and the forefoot hangs over the nosing ahead. A
 * sole endpoint parked inside the swing's clearance band starts or lands
 * in the volume the swing needs to clear. Shift the sole toward the open
 * side until that endpoint is beyond the band. The last tread has no riser
 * ahead, so the heel stands a margin onto it either way.
 *
 * @param stairs The flight's first nosing, tread and count.
 * @param length The sole's heel-to-toe length along the flight, metres.
 * @param margin The least distance a sole keeps from a riser, metres.
 * @param sign 1 up the flight, -1 down it.
 * @returns Where the heel stands along the flight on a tread, metres.
 */
export function prepareClimbStairsPrintsHeelOnTread(
  stairs: IClimbStairsPrintsRun,
  length: number,
  margin: number,
  sign: number,
): (level: number) => number {
  const { first, tread, count }: IClimbStairsPrintsRun = stairs;
  if (length <= tread - 2 * margin) {
    const ahead: number = (tread - length) / 2;
    return (level: number): number => first + (level - 1) * tread + ahead;
  }
  const near: number = margin - CLIMB_STAIRS_BOUNDS_EDGE_MARGIN;
  const heelBefore: number = tread - margin - length;
  const toeAfter: number = margin + length - tread;
  const up: number = Math.abs(heelBefore) > near ? heelBefore : -margin;
  const down: number = Math.abs(toeAfter) > near ? margin : tread + margin - length;
  return (level: number): number => {
    const edge: number = first + (level - 1) * tread;
    return edge + (level === count ? margin : sign > 0 ? up : down);
  };
}
