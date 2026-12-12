import type { IAutoMovieMotionHumanArmGeometry } from "@automovie/interface";

import type { IContext as IHumanArmTrajectoryModelContext } from "../human-arm-trajectory-model/IContext";

/**
 * Prepare whether a shape in the arm's way is read exactly as a solid.
 *
 * External shapes retain solid contact even at a held target. Own-body pairs
 * use the part-level reference in `prepareBodyContacts` and the arm's surface
 * probes.
 *
 * @param c The context.
 * @param a The arm.
 * @returns The preparation by the waypoint, whose reader tells, by a shape's
 *   index in the waypoint's frame, whether it is read as a solid.
 */
export function prepareExact(
  c: IHumanArmTrajectoryModelContext,
  a: number,
): (k: number) => (index: number) => boolean {
  const frames: readonly IAutoMovieMotionHumanArmGeometry.IFrame[] =
    c.frames[a]!;
  return (k: number): ((index: number) => boolean) => {
    const frame: IAutoMovieMotionHumanArmGeometry.IFrame = frames[k]!;
    const solid: boolean[] = frame.shapes.map(
      (s: IAutoMovieMotionHumanArmGeometry.IShape): boolean => s.external === true,
    );
    return (index: number): boolean => solid[index]!;
  };
}
