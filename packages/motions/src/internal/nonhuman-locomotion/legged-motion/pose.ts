import type { IAutoMovieMotionLegged } from "@automovie/interface";
import type { ILeggedPosePreparation } from "../ILeggedPosePreparation";

import { prepareLeggedPosture } from "../prepareLeggedPosture";

/**
 * Pose a quadruped through keyed stands and sits.
 *
 * Keyed postures follow Cheetah-Software `c71c5a1`,
 * `user/MIT_Controller/FSM_States/FSM_State_RecoveryStand.cpp`.
 * Seated support follows Packard and Alvarez's Canid Ethogram.
 */
export function pose<
  Gait extends string,
  Effector extends string,
  Link extends string,
>(
  props: IAutoMovieMotionLegged.IPose<Gait, Effector, Link>,
): ILeggedPosePreparation<Link> {
  return prepareLeggedPosture(props);
}
