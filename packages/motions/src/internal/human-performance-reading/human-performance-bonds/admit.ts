import type {
  IAutoMovieMotionPropWear,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionPropWearLink,
} from "@automovie/interface";

import type { IBound } from "./IBound";
import type { Refused } from "./Refused";
import { limbOf } from "./limbOf";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The limbs a link binds, refusing a malformed link.
 */
export function admit(
  wearer: string,
  wear: IAutoMovieMotionPropWear,
  link: IAutoMovieMotionPropWearLink,
  filmTime: number,
): IAutoMovieResult<readonly IBound[], IAutoMovieMotionError, null> {
  function refuse(
    axis: string,
    value: Refused,
    reason: string,
    fix: string,
  ): ReturnType<typeof refuseHumanMotion> {
    return refuseHumanMotion({
      kind: "parameter",
      performer: wearer,
      axis: `wears.link.${axis}`,
      value,
      reason,
      fix,
    }, filmTime);
  }
  if (link.slack < 0)
    return refuse(
      "slack",
      link.slack,
      "a binding's slack is a length of zero or more",
      "give the chain's or the rope's free length in metres",
    );
  const first: IBound | undefined = limbOf(wear.bone);
  if (first === undefined)
    return refuse(
      "bone",
      wear.bone,
      `${wear.prop} is worn on ${wear.bone}, which no limb carries`,
      "bind a wrist, a forearm, an ankle or a shin",
    );
  if (link.type === "target") return { success: true, value: [first] };
  const second: IBound | undefined = limbOf(link.bone);
  if (second === undefined)
    return refuse(
      "bone",
      link.bone,
      `${link.bone} lies on no limb`,
      "link a bone of another limb, such as the other wrist",
    );
  if (second.limb === first.limb)
    return refuse(
      "bone",
      link.bone,
      `${wear.bone} and ${link.bone} lie on one limb`,
      "link a bone of another limb, such as the other wrist",
    );
  return { success: true, value: [first, second] };
}
