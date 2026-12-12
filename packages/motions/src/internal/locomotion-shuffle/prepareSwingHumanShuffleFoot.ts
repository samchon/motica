import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMotionSampling,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanFoot,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanFootPoint } from "../dance-choreography/prepareHumanFootPoint";
import { HUMAN_FOOT_BEARING } from "../foot-support/HUMAN_FOOT_BEARING";
import { humanFootHeading } from "../foot-support/humanFootHeading";
import { humanFootPitch } from "../foot-support/humanFootPitch";
import { prepareHumanFootPivotPlacement } from "../foot-support/prepareHumanFootPivotPlacement";
import { prepareHumanFootSwing } from "../foot-support/prepareHumanFootSwing";
import type { IHumanShuffle } from "./IHumanShuffle";
import type { IHumanShuffleFeet } from "./IHumanShuffleFeet";
import { prepareCircled } from "./prepare-swing-human-shuffle-foot/prepareCircled";
import { prepareHumanShufflePivotRise } from "./prepareHumanShufflePivotRise";
import { prepareStraight } from "./prepare-swing-human-shuffle-foot/prepareStraight";

/**
 * A foot's place part of the way through a step: a pivot foot rises onto its
 * ball and turns about it on the floor (`prepareHumanShufflePivotRise`), a
 * foot of a turning stance circles its centre, and any other moves straight,
 * lifted by the clearance when it steps and not at all when it is dragged.
 */
export function prepareSwingHumanShuffleFoot(
  body: IAutoMovieMotionHumanBody,
  shuffle: IHumanShuffle,
  feet: readonly IHumanShuffleFeet[],
  side: AutoMovieHumanSide,
): (
  index: number,
) => (ratio: number) => IAutoMovieMotionHumanFoot.IPlacement {
  const share: (u: number) => number =
    AutoMovieEngineMotionSampling.prepareMinimumJerk().share;
  if (side === shuffle.pivot) {
    const pivot: ReturnType<typeof prepareHumanFootPivotPlacement> =
      prepareHumanFootPivotPlacement(body, side, {
        type: "socket",
        socket: "ball",
      });
    const ball: (
      foot: IAutoMovieMotionHumanFoot.IPlacement,
    ) => IAutoMovieVector3 = prepareHumanFootPoint(body, side, "ball")();
    const rise: (index: number, ratio: number) => number =
      prepareHumanShufflePivotRise(body, shuffle, side);
    return (
      index: number,
    ): ((ratio: number) => IAutoMovieMotionHumanFoot.IPlacement) => {
      const from: IAutoMovieMotionHumanFoot.IPlacement = feet[index]![side];
      const point: IAutoMovieVector3 = ball(from);
      const heading: number = humanFootHeading(from.rotation);
      const pitch: number = humanFootPitch(from.rotation);
      // The heel's rise pitches the foot toes down about the ball.
      return (ratio: number): IAutoMovieMotionHumanFoot.IPlacement =>
        pivot(
          point,
          heading + shuffle.turn * share(ratio),
          pitch - rise(index, ratio),
        );
    };
  }
  const rise: number =
    side !== shuffle.first && shuffle.drag ? 0 : shuffle.clearance;
  return (
    index: number,
  ): ((ratio: number) => IAutoMovieMotionHumanFoot.IPlacement) => {
    const from: IAutoMovieMotionHumanFoot.IPlacement = feet[index]![side];
    const to: IAutoMovieMotionHumanFoot.IPlacement = feet[index + 1]![side];
    const circles: boolean =
      shuffle.turn !== 0 && !(shuffle.swap && index === shuffle.count - 1);
    if (!circles && rise > 0)
      return prepareHumanFootSwing(
        body, side, from, to, rise,
        HUMAN_FOOT_BEARING + AutoMovieEngineFilmTolerance.REFINEMENT,
      );
    const swing: (ratio: number) => IAutoMovieMotionHumanFoot.IPlacement =
      circles
        ? prepareCircled(shuffle, from, feet[index + 1]!.centre!)
        : prepareStraight(from, to);
    const height: number = to.ankle.y - from.ankle.y;
    return (ratio: number): IAutoMovieMotionHumanFoot.IPlacement => {
      const u: number = share(ratio);
      const swung: IAutoMovieMotionHumanFoot.IPlacement = swing(u);
      return {
        ankle: {
          ...swung.ankle,
          y: from.ankle.y + height * u + 4 * rise * u * (1 - u),
        },
        rotation: swung.rotation,
      };
    };
  };
}
