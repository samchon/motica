import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanMeeting,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IAnchor as IHumanHoldMeshAnchor } from "../interaction-mesh/human-hold-mesh/IAnchor";
import type { IJoint as IHumanHoldMeshJoint } from "../interaction-mesh/human-hold-mesh/IJoint";
import { requireHumanMeetingMeshJoint } from "./requireHumanMeetingMeshJoint";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Bind the fixed joints in authored order. */
export function prepareHumanMeetingMeshAnchors(
  anchors: readonly IAutoMovieMotionHumanMeeting.IGroupMeshAnchor[],
  index: ReadonlyMap<string, number>,
  keys: readonly IAutoMovieMotionHumanMeeting.IMeshKey[],
): IAutoMovieResult<readonly IHumanHoldMeshAnchor[], IAutoMovieMotionError, null> {
  const seen: Map<number, Set<AutoMovieHumanoidBone>> = new Map();
  const prepared: IHumanHoldMeshAnchor[] = [];
  for (const [i, anchor] of anchors.entries()) {
    const axis: string = `anchors[${i}]`;
    const admitted: ReturnType<typeof requireHumanMeetingMeshJoint> =
      requireHumanMeetingMeshJoint(anchor, axis, index, keys);
    if (!admitted.success) return admitted;
    const joint: IHumanHoldMeshJoint = admitted.value;
    let bones: Set<AutoMovieHumanoidBone> | undefined = seen.get(joint.role);
    if (bones === undefined) {
      bones = new Set();
      seen.set(joint.role, bones);
    }
    if (bones.has(joint.bone))
      return refuseHumanMotion({
        kind: "parameter",
        axis,
        value: anchor.bone,
        reason: "this role's joint already has an anchor",
        fix: "give that joint one fixed point",
      });
    bones.add(joint.bone);
    prepared.push({ ...joint, point: anchor.point });
  }
  return { success: true, value: prepared };
}
