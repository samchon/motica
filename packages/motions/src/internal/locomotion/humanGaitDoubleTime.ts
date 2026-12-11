import { AutoMovieEngineGravity } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGait,
  IAutoMovieMotionHumanWalkGait,
} from "@automovie/interface";

import { RUN_GAITS } from "../gait-admission/RUN_GAITS";
import { planHumanGait } from "../gait-admission/planHumanGait";
import type { IHumanStyledGait } from "./IHumanStyledGait";
import { HUMAN_GAIT_DOUBLE } from "./HUMAN_GAIT_DOUBLE";
import { HUMAN_GAIT_MARCH } from "./HUMAN_GAIT_MARCH";
import { HumanGaitCounted } from "./HumanGaitCounted";
import { HumanGaitDistance } from "./HumanGaitDistance";
import { prepareHumanGaitStyled } from "./prepareHumanGaitStyled";

/**
 * Double time: the drill step at 180 a minute, run as a jog that keeps the
 * count.
 */
export const humanGaitDoubleTime: IHumanStyledGait<IAutoMovieMotionHumanGait.IParams> =
  prepareHumanGaitStyled(
    "doubleTime",
    (
      context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGait.IParams>,
    ): ReturnType<typeof planHumanGait> => {
      const l: number = context.body.measure.hipHeight;

      // As the march: the nearest whole number of drill steps, taken at the
      // cadence.
      const way: number = HumanGaitDistance(context);
      const step: number = HumanGaitCounted(
        way,
        Math.max(2, Math.round(way / HUMAN_GAIT_DOUBLE.step)),
      );
      const speed: number = (step * HUMAN_GAIT_DOUBLE.cadence) / 60;
      const gait: IAutoMovieMotionHumanWalkGait = {
        ...RUN_GAITS.jog,
        froude: (speed * speed) / (AutoMovieEngineGravity.STANDARD * l),
        step: (): number => step / l,
        unevenness: HUMAN_GAIT_MARCH.unevenness,
        called: true,
      };
      return planHumanGait(context, { gait });
    },
  );
