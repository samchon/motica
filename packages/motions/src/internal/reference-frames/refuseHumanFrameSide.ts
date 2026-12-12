import type { IAutoMovieMotionFrameTargetPlace } from "@automovie/interface";

import { refuseHumanFramePlaceLeg } from "./refuseHumanFramePlaceLeg";
import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";

/** A sided body place needs a side. Only a hang accepts a leg. */
export function refuseHumanFrameSide(
  target: IAutoMovieMotionFrameTargetPlace,
): IHumanMotionAbortProps | undefined {
  if (target.side === undefined)
    return {
      kind: "parameter",
      axis: "target.side",
      value: target.name,
      reason: `a ${target.name} place is taken by one limb`,
      fix: "name the side of the hand or foot it is taken for",
    };
  if (target.limb === "leg" && target.name !== "hang")
    return refuseHumanFramePlaceLeg(target);
  return undefined;
}
