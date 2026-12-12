import type { IAutoMovieMotionProp } from "@automovie/interface";

import type { AutoMovieMotionMachine } from "../../../entity/AutoMovieMotionMachine";
import { articulate } from "../prop-motion/articulate";

/**
 * Move a drawbridge hinge, engine crank or straight-rail carriage between
 * stops. The placed rig supplies the hinge or slide axis and each follower's
 * coupling. Only the motor receives a track.
 *
 * @throws {Error} When the motion profile refuses the stroke.
 */
export function stroke<Link extends string>(
  props: AutoMovieMotionMachine.IStroke<Link>,
): IAutoMovieMotionProp.IArticulateResult<Link> {
  return articulate({
    entity: props.entity,
    placement: props.placement,
    tracks: [
      {
        link: props.motor,
        profile: { ...props.stroke, type: "jerk-limited" },
      },
    ],
  });
}
