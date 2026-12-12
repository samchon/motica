import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Read the action whose material frame bears the performer. */
export function readMeetingBearingAnchor(
  context: IAutoMovieMotionHumanActionContext,
  anchor: string | undefined,
): ReturnType<IAutoMovieMotionHumanActionContext["action"]> {
  if (anchor === undefined)
    return refuseHumanMotion({
      kind: "participant",
      axis: "anchor",
      value: anchor,
      reason: "a segment hold needs the partner's earlier placed action",
      fix: "Name the partner's earlier placed action in the anchor.",
    });
  return context.action(anchor);
}
