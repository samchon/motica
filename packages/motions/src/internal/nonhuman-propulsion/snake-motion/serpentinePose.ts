import type { AutoMovieMotionSnake } from "../../../entity/AutoMovieMotionSnake";
import { prepareChainWavePose } from "../prepareChainWavePose";

/**
 * Play a fixed-head serpenoid wave in the XZ plane on a snake's hinges.
 *
 * @see {@link AutoMovieMotionSnake.serpentinePose} for the chain and placement.
 */
export function serpentinePose<Link extends string>(
  props: AutoMovieMotionSnake.ISerpentinePose<Link>,
): AutoMovieMotionSnake.ISerpentinePoseResult<Link> {
  const { entity, hinges, placement, start, end, ...wave } = props;
  return prepareChainWavePose(
    entity,
    hinges,
    { ...wave, type: "serpenoid", plane: { x: 1, y: 0, z: 0 } },
    placement,
    start,
    end,
  );
}
