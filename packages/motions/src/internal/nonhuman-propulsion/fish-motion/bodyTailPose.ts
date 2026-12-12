import type { AutoMovieMotionFish } from "../../../entity/AutoMovieMotionFish";
import { prepareChainWavePose } from "../prepareChainWavePose";

/**
 * Play a transverse body wave in the XZ plane on a fish's hinges.
 *
 * @see {@link AutoMovieMotionFish.bodyTailPose} for the chain and placement.
 */
export function bodyTailPose<Link extends string>(
  props: AutoMovieMotionFish.IBodyTailPose<Link>,
): AutoMovieMotionFish.IBodyTailPoseResult<Link> {
  const { entity, hinges, placement, start, end, ...wave } = props;
  return prepareChainWavePose(
    entity,
    hinges,
    { ...wave, type: "transverse", plane: { x: 1, y: 0, z: 0 } },
    placement,
    start,
    end,
  );
}
