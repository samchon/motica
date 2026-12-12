import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import { prepareHumanBeneath } from "../reference-frames/prepareHumanBeneath";
import { preparePlantedHumanStance } from "./preparePlantedHumanStance";

/** Read the planted posture of previously admitted tracks during playback. */
export function prepareReadHumanStance(
  context: IAutoMovieMotionHumanActionContext,
): (t: number) => IAutoMovieMotionHumanPosture {
  const read: ReturnType<typeof prepareHumanBeneath> = prepareHumanBeneath(context);
  const plant: ReturnType<typeof preparePlantedHumanStance> = preparePlantedHumanStance(context);
  return (t: number): IAutoMovieMotionHumanPosture => plant(read(t), t);
}
