import { AutoMovieEngineRomTolerance } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
} from "@automovie/interface";

import { HUMAN_ARM_TRAJECTORY_STEP } from "../../arm-trajectory/HUMAN_ARM_TRAJECTORY_STEP";
import { HUMAN_BALANCE_TOLERANCE } from "../../balance-authoring/HUMAN_BALANCE_TOLERANCE";
import { prepareHumanPostureCorrection } from "../../walking-terrain/posture-correction/prepareHumanPostureCorrection";
import type { prepareBearingTrunkBalance } from "../bracing/prepareBearingTrunkBalance";

/**
 * The crawl's whole primitive with its trunk correction solved at its knots on
 * the crawl over its standing base and read from their trajectory
 * (`prepareHumanPostureCorrection`).
 * Parameter window: The trunk's balance window.
 * Parameter whole: The crawl's primitive over every channel.
 * Parameter adjust: The exact trunk correction.
 * Parameter standing: The standing posture the crawl's base holds.
 * Returns: The primitive with the correction read from its trajectory.
 */
export function crawlCorrected(
  window: NonNullable<IAutoMovieMotionHumanBalance.Window>,
  whole: IAutoMovieMotionHumanPrimitive,
  adjust: NonNullable<ReturnType<typeof prepareBearingTrunkBalance>["value"]>,
  standing: IAutoMovieMotionHumanPosture,
): IAutoMovieMotionHumanPrimitive {
  // The base the crawl is written over holds its standing posture, so the
  // crawl at a second is its primitive over that posture.
  const trajectory: ReturnType<typeof prepareHumanPostureCorrection> =
    prepareHumanPostureCorrection(
      (t: number): IAutoMovieMotionHumanPosture => whole.write(standing, t),
      window,
      [],
      (
        posture: IAutoMovieMotionHumanPosture,
        t: number,
      ): IAutoMovieMotionHumanPosture => adjust(posture, t),
      {
        root: HUMAN_BALANCE_TOLERANCE,
        angle: AutoMovieEngineRomTolerance,
        step: HUMAN_ARM_TRAJECTORY_STEP,
      },
    );
  return {
    ...whole,
    write: (
      ...args: Parameters<IAutoMovieMotionHumanPrimitive["write"]>
    ): IAutoMovieMotionHumanPosture => trajectory(whole.write(...args), args[1]),
  };
}
