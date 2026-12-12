import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import { HUMAN_BALANCE_REACH } from "../balance-authoring/HUMAN_BALANCE_REACH";
import { prepareHumanBalanceMargin } from "../balance-reading/prepareHumanBalanceMargin";
import { prepareHumanBalanceOffset } from "../balance-reading/prepareHumanBalanceOffset";
import { prepareHumanBalanceShift } from "../balance-reading/prepareHumanBalanceShift";
import { placeHumanRoot } from "../body-placement/placeHumanRoot";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The hips' backward shift along the heading that puts the centre of mass of
 * an extended posture over the feet where they bear (`humanBalanceShift`
 * within `HUMAN_BALANCE_REACH`).
 * Parameter body: The body.
 * Returns: The solve of the shift, metres, positive back, from the posture at
 * a limb's fullest extension.
 * `base` on `balance` when the nearest place of the hips the search reaches
 * still leaves the centre of mass outside the feet.
 */
export function prepareHumanTrunkPoseBalanced(
  body: IAutoMovieMotionHumanBody,
): (extended: IAutoMovieMotionHumanPosture, filmTime?: number) => IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const shift: (
    build: (back: number) => IAutoMovieMotionHumanPosture,
    range?: number,
    target?: number,
  ) => number = prepareHumanBalanceShift(body);
  const marginOf: (posture: IAutoMovieMotionHumanPosture) => number =
    prepareHumanBalanceMargin(body);
  const offsetOf: (posture: IAutoMovieMotionHumanPosture) => number =
    prepareHumanBalanceOffset(body);
  return (extended: IAutoMovieMotionHumanPosture, filmTime?: number): IAutoMovieResult<number, IAutoMovieMotionError, null> => {
    function shifted(b: number): IAutoMovieMotionHumanPosture {
      return placeHumanRoot(extended, {
        point: { x: 0, y: 0, z: -b },
        yaw: 0,
      });
    }
    const back: number = shift(
      shifted,
      // The extended posture is the caller's, so its hips may stand anywhere
      // the planted legs let them: a body tipped whole about its feet has
      // them most of a leg's length ahead.
      HUMAN_BALANCE_REACH,
    );
    // No place of the hips holds the pose when the nearest one still leaves
    // the centre of mass outside the feet.
    const held: IAutoMovieMotionHumanPosture = shifted(back);
    const margin: number = marginOf(held);
    if (back !== 0 && margin <= 0) {
      const ahead: number = offsetOf(held);
      return refuseHumanMotion({
        kind: "base",
        axis: "balance",
        value: Number(ahead.toFixed(4)),
        feasible: { kind: "range", minimum: null, maximum: 0, unit: "m" },
        reason: `the extended pose cannot be balanced over the feet: with the hips ${(back * 1000).toFixed(0)} mm back, the nearest place the search reaches, the centre of mass still stands ${(ahead * 1000).toFixed(0)} mm ahead of the middle of the feet where they bear and ${(-margin * 1000).toFixed(0)} mm outside the feet`,
        fix: "pitch the trunk less, hold the limbs nearer, or give the body a support or a step",
      }, filmTime);
    }
    return { success: true, value: back };
  };
}
