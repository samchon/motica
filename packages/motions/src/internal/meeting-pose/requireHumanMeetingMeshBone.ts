import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanMeeting,
  IAutoMovieResolvedBone,
  IAutoMovieResult,
} from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";


/** Require a contact joint in the role's resolved key pose. */
export function requireHumanMeetingMeshBone(
  key: IAutoMovieMotionHumanMeeting.IMeshKey,
  bone: AutoMovieHumanoidBone,
  axis: string,
  role: string,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  if (key.bones[AutoMovieEngineBoneIndex[bone]] === undefined)
    return refuseHumanMotion({
      kind: "parameter",
      axis,
      value: bone,
      feasible: { kind: "alternatives", values: key.bones.flatMap(
          (each: IAutoMovieResolvedBone | undefined): string[] =>
            each === undefined ? [] : [each.bone],
        ) },
      reason: `the key pose of the role "${role}" has no joint ${bone}`,
      fix: "name a joint the role's key pose resolves",
    });
  return { success: true, value: undefined };
}
