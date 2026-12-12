import type {
  IAutoMovieErrorRange,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanJoints,
  IAutoMovieMotionHumanRepeatJoint,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieMotionHumanRepeat } from "../../authoring/AutoMovieMotionHumanRepeat";
import { prepareHumanRangeLimit } from "../reach-range/prepareHumanRangeLimit";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/** Construct joint-cycle offsets from signed clinical excursion shares. */
export function prepareHumanRepeatJointOrbit(
  props: AutoMovieMotionHumanRepeat.IJointOrbit,
): IAutoMovieResult<IAutoMovieMotionHumanRepeatJoint, IAutoMovieMotionError, null> {
  const range: IAutoMovieErrorRange = { kind: "range", minimum: -1, maximum: 1, unit: "share" };
  const flexion: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("flexion", props.flexion, range);
  const abduction: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("abduction", props.abduction, range);
  if (!flexion.success || !abduction.success)
    return { success: false, value: null, errors: [
      ...(flexion.success ? [] : flexion.errors),
      ...(abduction.success ? [] : abduction.errors),
    ] };
  const angles: IAutoMovieMotionHumanJoints.Angles = {};
  const orbit: IAutoMovieMotionHumanJoints.Angles = {};
  for (const bone of props.bones) {
    const limit: ReturnType<typeof prepareHumanRangeLimit> =
      prepareHumanRangeLimit(bone);
    angles[bone] = [flexion.value * (limit("flexion") ?? 0), 0, 0];
    orbit[bone] = [0, abduction.value * (limit("abduction") ?? 0), 0];
  }
  return { success: true, value: { type: "joint", angles, orbit } };
}
