import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanBalanceReadingPlaced } from "../balance-reading/IHumanBalanceReadingPlaced";
import {
  prepareHumanBalanceReadingPlacement,
} from "../balance-reading/prepareHumanBalanceReadingPlacement";

/**
 * Read the centre against the soles the balance request must keep planted.
 */
export function preparePlacedHumanBalanceCentre(
  context: IAutoMovieMotionHumanActionContext,
): (
  posture: IAutoMovieMotionHumanPosture,
) => IAutoMovieResult<[IAutoMovieVector3, IAutoMovieVector3[]], IAutoMovieMotionError, null> {
  const place: (
    posture: IAutoMovieMotionHumanPosture,
  ) => IHumanBalanceReadingPlaced = prepareHumanBalanceReadingPlacement(
    context.body, undefined, undefined, undefined, "planted",
  );
  return (
    posture: IAutoMovieMotionHumanPosture,
  ): IAutoMovieResult<[IAutoMovieVector3, IAutoMovieVector3[]], IAutoMovieMotionError, null> => {
    const placed: IHumanBalanceReadingPlaced = place(posture);
    if (placed.admission?.success === false) return placed.admission;
    return { ...placed.admission, success: true, value: [placed.centre, placed.base] };
  };
}
