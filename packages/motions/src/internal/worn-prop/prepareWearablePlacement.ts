import type {
  AutoMovieHumanoidRegion,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanProp,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanTrunkRegion } from "../trunk-pose/prepareHumanTrunkRegion";
import type { IPreparedWearablePlacement } from "./prepare-wearable-placement/IPreparedWearablePlacement";
import { alignment } from "./prepare-wearable-placement/alignment";
import { preparePlaced } from "./prepare-wearable-placement/preparePlaced";
import { socketOf } from "./prepare-wearable-placement/socketOf";

/** Bind the wear socket to the body region before posing the wearable. */
export function prepareWearablePlacement(
  body: IAutoMovieMotionHumanBody,
  prop: IAutoMovieMotionHumanProp,
  region: AutoMovieHumanoidRegion,
  filmTime?: number,
): IAutoMovieResult<IPreparedWearablePlacement, IAutoMovieMotionError, null> {
  const socket: ReturnType<typeof socketOf> = socketOf(prop, filmTime);
  if (!socket.success) return socket;
  const wear: typeof socket.value = socket.value;
  const align: ReturnType<typeof alignment> = alignment(wear);
  const place: ReturnType<typeof preparePlaced> = preparePlaced(wear);
  const trunk: ReturnType<typeof prepareHumanTrunkRegion> =
    prepareHumanTrunkRegion({ body, region });
  return { ...socket, value: { wear, align, place, trunk } };
}
