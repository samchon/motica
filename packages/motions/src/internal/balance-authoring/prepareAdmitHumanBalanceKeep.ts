import { AutoMovieEngineKinematics } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBalanceWindow,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_BALANCE_RANGE } from "./HUMAN_BALANCE_RANGE";
import { preparePlacedHumanBalanceCentre } from "./preparePlacedHumanBalanceCentre";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Refuse a centre beyond the shift range off the support at a second.
 */
export function prepareAdmitHumanBalanceKeep(
  context: IAutoMovieMotionHumanActionContext,
  window: IAutoMovieMotionHumanBalanceWindow,
): (t: number, posture: IAutoMovieMotionHumanPosture) => IAutoMovieResult<null, IAutoMovieMotionError> {
  const placedCentre: (
    posture: IAutoMovieMotionHumanPosture,
  ) => [IAutoMovieVector3, IAutoMovieVector3[]] = preparePlacedHumanBalanceCentre(
    context,
  );
  return (t: number, posture: IAutoMovieMotionHumanPosture): IAutoMovieResult<null, IAutoMovieMotionError> => {
    const measured: ReturnType<typeof readHumanValidation<ReturnType<typeof placedCentre>>> =
      readHumanValidation(context, (): ReturnType<typeof placedCentre> => placedCentre(posture), t);
    if (!measured.success) return measured;
    const [centre, base]: ReturnType<typeof placedCentre> = measured.value;
    const margin: number =
      AutoMovieEngineKinematics.prepareResolveAutoMovieCenterOfMassMargin(base)(
        centre,
      );
    if (margin < -HUMAN_BALANCE_RANGE)
      return refuseHumanMotion({
        kind: "base",
        axis: "by",
        value: window.by,
        feasible: {
          kind: "range",
          minimum: -HUMAN_BALANCE_RANGE,
          maximum: null,
          unit: "metres",
        },
        reason: `the centre lies ${(-margin).toFixed(3)} m off the support at ${t.toFixed(3)} s, beyond the ${HUMAN_BALANCE_RANGE} m a ${window.by} shift reaches`,
        fix: "step under the load (Step.stance) or reach less",
      }, context.offset + t, centre);
    return { success: true, value: null };
  };
}
