import {
  AutoMovieEngineMotionMechanism,
  AutoMovieEngineMotionProfile,
  type IAutoMovieEngineKernelError,
} from "@automovie/engine";
import type {
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionPose,
  IAutoMovieMotionProfile,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { AutoMovieMotionRail } from "../../../entity/AutoMovieMotionRail";
import { preparePose } from "./preparePose";
import { tripInstants } from "./tripInstants";
import { tripRange } from "./tripRange";

/**
 * Drive a cable carriage along its authored cable centreline.
 *
 * The path constraint follows Jolt `7f019b7`,
 * `Jolt/Physics/Constraints/PathConstraint.cpp`.
 *
 */
export function cableCar<Link extends string>(
  props: AutoMovieMotionRail.ICableCar<Link>,
): IAutoMovieResult<IAutoMovieMotionEntityPlan<Link>, IAutoMovieEngineKernelError<AutoMovieEngineMotionProfile.ProfileRefusal | "head">, null> {
  const refused: IAutoMovieEngineKernelError<"head"> | null = tripRange(props, 0);
  if (refused !== null) return { success: false, value: null, errors: [refused] };
  const { entity, mount, path, run } = props;
  const prepared: ReturnType<typeof AutoMovieEngineMotionProfile.prepare> =
    AutoMovieEngineMotionProfile.prepare({ ...run, type: "jerk-limited" });
  if (!prepared.success) return prepared;
  const motion: IAutoMovieMotionProfile.IPlan = prepared.value;
  const place = preparePose<Link>(mount);
  const along: (distance: number) => IAutoMovieRigidTransform =
    AutoMovieEngineMotionMechanism.prepareAlong({ path, ratio: 1 });
  const { start, end, at } = motion;
  return {
    success: true,
    value: {
      entity,
      start,
      end,
      instants: tripInstants(start, end),
      cycles: [],
      rate: (): null => null,
      pose: (t: number): IAutoMovieMotionPose<Link> =>
        place(along(at(t).value)),
    },
  };
}
