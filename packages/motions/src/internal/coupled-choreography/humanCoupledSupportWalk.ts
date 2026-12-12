import type {
  IAutoMovieMotionHumanCoupled,
  IAutoMovieMotionHumanMutual,
} from "@automovie/interface";

import type { HumanCoupledSupportWalkRole } from "./HumanCoupledSupportWalkRole";

/**
 * One person walked between two helpers on their own feet, all three facing
 * the same way: the `helper` on the helped person's left and the `second` on
 * their right each perform `supportingWalk`, and the `helped` person
 * `supportedWalk` between them, planned first, so each helper's hands close on
 * the helped person's regions as they walk. All three walk at one shared speed
 * for `duration` seconds' distance, 2 s when absent (provisional); helping a
 * frail or injured person walk.
 */
export const humanCoupledSupportWalk: IAutoMovieMotionHumanMutual<
  IAutoMovieMotionHumanCoupled.ISupportWalk,
  HumanCoupledSupportWalkRole
> = {
  name: "supportWalk",
  roles: ["helped", "helper", "second"],
  act: (
    role: HumanCoupledSupportWalkRole,
    params: IAutoMovieMotionHumanCoupled.ISupportWalk,
    cast: Readonly<Record<HumanCoupledSupportWalkRole, string>>,
  ): IAutoMovieMotionHumanMutual.IAct => {
    const duration: IAutoMovieMotionHumanCoupled.ISupportWalk =
      params?.duration === undefined ? {} : { duration: params.duration };
    if (role === "helped")
      return {
        name: "supportedWalk",
        params: {
          ...duration,
          helper: cast.helper,
          second: cast.second,
        } satisfies IAutoMovieMotionHumanCoupled.ISupportedWalk,
      };
    return {
      name: "supportingWalk",
      params: {
        ...duration,
        of: cast.helped,
        beside: role === "helper" ? cast.second : cast.helper,
        side: role === "helper" ? "left" : "right",
      } satisfies IAutoMovieMotionHumanCoupled.ISupportingWalk,
    };
  },
};
