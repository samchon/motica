import type { IAutoMovieMotionError, IAutoMovieMotionHumanMeeting, IAutoMovieResult } from "@automovie/interface";

import type { IJoint as IHumanHoldMeshJoint } from "../interaction-mesh/human-hold-mesh/IJoint";
import { requireHumanMeetingMeshBone } from "./requireHumanMeetingMeshBone";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Admit a declared endpoint on the mesh cast. */
export function requireHumanMeetingMeshJoint(
  endpoint: IAutoMovieMotionHumanMeeting.IGroupMeshJoint,
  axis: string,
  index: ReadonlyMap<string, number>,
  keys: readonly IAutoMovieMotionHumanMeeting.IMeshKey[],
): IAutoMovieResult<IHumanHoldMeshJoint, IAutoMovieMotionError, null> {
  const role: number | undefined = index.get(endpoint.role);
  if (role === undefined)
    return refuseHumanMotion({
      kind: "parameter",
      axis: `${axis}.role`,
      value: endpoint.role,
      feasible: { kind: "alternatives", values: [...index.keys()] },
      reason: "the contact names a role outside the key pose's cast",
      fix: "name a role that the key pose adapts",
    });
  const bone: ReturnType<typeof requireHumanMeetingMeshBone> = requireHumanMeetingMeshBone(
    keys[role]!,
    endpoint.bone,
    `${axis}.bone`,
    endpoint.role,
  );
  return bone.success
    ? { ...bone, value: { role, bone: endpoint.bone } }
    : bone;
}
