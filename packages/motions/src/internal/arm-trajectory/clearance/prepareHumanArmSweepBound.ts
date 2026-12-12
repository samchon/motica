import {
  AutoMovieEngineMotionBound,
  AutoMovieEngineVector3,
  type AutoMovieEnginePhysicsGjkTypes,
} from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { IHumanArmTrajectoryLinksStep } from "../kinematics/IHumanArmTrajectoryLinksStep";
import { prepareHumanArmSweepHalfStepCarry } from "./prepareHumanArmSweepHalfStepCarry";

/**
 * The motion bound the arm's sweeps (`HumanArmTrajectorySweep.links`) certify
 * frame steps by, prepared once per trajectory: conservative advancement
 * (Mirtich 1996, "Impulse-based Dynamic Simulation of Rigid Body Systems",
 * PhD thesis, UC Berkeley, ch. 3) leaves a step unread while what the sweep
 * reads there can have moved less than the clearance a step already read
 * showed, and these bounds give that movement in closed form
 * (`AutoMovieEngineMotionBound`).
 *
 * The bound applies to the audit chords between carried frame vertices.
 * Per frame step it uses the farthest any
 * point of its solids moves between the step's two frames, carried into the
 * shape's frame at the interval's first waypoint as the casts carry them
 * (`HumanArmTrajectoryLinks.cast`), over the steps' seconds from that
 * waypoint. None where the interval has no step.
 * Parameter along: Each frame's elapsed time from the interval's first.
 * Parameter carries: Each frame's transform into the first frame of the shape.
 * Returns: The bound at the interval's placed solids and the audit part, in
 * metres over seconds from the first frame, or none for an interval of one frame.
 */
export function prepareHumanArmSweepBound(
  along: readonly number[],
  carries: readonly ReturnType<typeof prepareHumanArmSweepHalfStepCarry>[],
): (
  steps: readonly IHumanArmTrajectoryLinksStep[],
  part: number,
) => AutoMovieEngineMotionBound.IWindow | undefined {
  return (
    steps: readonly IHumanArmTrajectoryLinksStep[],
    part: number,
  ): AutoMovieEngineMotionBound.IWindow | undefined => {
    // The part's solids' points at each frame, carried, in solid and point order.
    const carried: IAutoMovieVector3[][] = steps.map(
      (step: IHumanArmTrajectoryLinksStep, i: number): IAutoMovieVector3[] => {
        const solids = step.solids[part] ?? [];
        if (!solids.some((solid) => solid.points.length !== 0)) return [];
        const carry = carries[i]!;
        return solids.flatMap(
          (solid: AutoMovieEnginePhysicsGjkTypes.ISolid): IAutoMovieVector3[] =>
            solid.points.map(
              (p: IAutoMovieVector3): IAutoMovieVector3 =>
                carry(p).point,
            ),
        );
      },
    );

    const speeds: number[] = carried.slice(1).map((after, i): number => {
      const before: IAutoMovieVector3[] = carried[i]!;
      let most: number = 0;
      for (let m: number = 0; m < after.length; ++m)
        most = Math.max(
          most,
          AutoMovieEngineVector3.distance(before[m]!, after[m]!),
        );
      return most / (along[i + 1]! - along[i]!);
    });
    if (speeds.length === 0) return undefined;
    const bound = AutoMovieEngineMotionBound.prepare(
      speeds.map((speed: number, i: number) => ({
        start: along[i]!,
        end: along[i + 1]!,
        speed,
      })),
    );
    if (!bound.success || bound.value === null) return undefined;
    const window = bound.value.prepareWindow(bound.value.interval);
    return window.success ? (window.value ?? undefined) : undefined;
  };
}
