import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../authoring/AutoMovieMotionHumanBend";
import { prepareWardrobeFootSupport } from "./prepareWardrobeFootSupport";

/** Solve the leg goals before binding the obstacle profile for the wrist. */
export function prepareWardrobeFootPlacedBend(
  body: IAutoMovieMotionHumanBody,
  hand: AutoMovieHumanSide,
): (
  posture: IAutoMovieMotionHumanPosture,
) => (wrist: IAutoMovieMotionHumanHand.IWrist) => IAutoMovieVector3 {
  const support = prepareWardrobeFootSupport(body);
  const bend: (placed: Parameters<ReturnType<typeof AutoMovieMotionHumanBend.prepareSolveAt>>[0]) => AutoMovieMotionHumanBend.PlacedPresetReader = AutoMovieMotionHumanBend.prepareSolveAt({
    body,
    side: hand,
    fallback: "hang",
  });
  return (posture: IAutoMovieMotionHumanPosture) => {
    const placed: AutoMovieMotionHumanBend.PlacedPresetReader = bend({ posture, trunk: support(posture) });
    return (wrist: IAutoMovieMotionHumanHand.IWrist): IAutoMovieVector3 => placed(wrist).value;
  };
}
