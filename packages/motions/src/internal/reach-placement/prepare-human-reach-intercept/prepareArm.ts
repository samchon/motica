import type {
  AutoMovieHumanSide,
  IAutoMovieMotionGoal,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanReach,
  IAutoMovieMotionHumanVariation,
  IAutoMovieVector3,
} from "@automovie/interface";

import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { AutoMovieMotionHumanReach } from "../../../authoring/AutoMovieMotionHumanReach";
import { AutoMovieMotionHumanVariation } from "../../../authoring/AutoMovieMotionHumanVariation";
import { prepareCheckHumanReach } from "../prepareCheckHumanReach";
import type { IArm } from "./IArm";
import type { IFlight } from "./IFlight";
import type { IReading } from "./IReading";

/**
 * A hand read through the reach owner: the palm measured to the prop's centre
 * within the margin (`AutoMovieMotionHumanReach.measure`), half the prop's
 * width added to the slack and taken off the travel, since the palm meets the
 * near surface; and the aimed movement's time over that travel at the
 * performer's skill (`AutoMovieMotionHumanVariation.accuracy`).
 */
export function prepareArm(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  flight: IFlight,
  margin: IAutoMovieMotionGoal.IMargin,
): IArm {
  const half: number = flight.width / 2;
  const limb: IAutoMovieMotionHumanReach.Limb =
    side === "left" ? "leftArm" : "rightArm";
  const measure: ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasurePoint> = AutoMovieMotionHumanReach.prepareMeasurePoint(context, {
    limb,
    side,
    effector: { type: "hand", side, surface: "palm" },
    margin,
  });
  const shoulder: ReturnType<typeof prepareCheckHumanReach> = prepareCheckHumanReach(context.body, limb);
  return {
    side,
    read(
      point: IAutoMovieVector3,
      relative: IAutoMovieVector3,
      carried: IAutoMovieMotionHumanPosture | undefined,
    ): ReturnType<IArm["read"]> {
      const judged: ReturnType<typeof measure> = measure(relative);
      if (!judged.success) return judged;
      const measured: IAutoMovieMotionHumanReach.IMeasured = judged.value;
      const slack: number =
        carried === undefined
          ? measured.slack
          : measured.reach - shoulder(carried, point).distance;
      const travel: number = Math.max(0, measured.travel - half);
      const timing: ReturnType<typeof AutoMovieMotionHumanVariation.accuracy> =
        AutoMovieMotionHumanVariation.accuracy(context, {
          distance: travel,
          target: flight.width,
        });
      if (!timing.success) return withContactWarnings(timing, judged);
      const accurate: IAutoMovieMotionHumanVariation.IAccurate = timing.value;
      const reading: IReading = {
        slack: slack + half,
        travel,
        needed: accurate.duration,
        uses: accurate.uses,
      };
      return withContactWarnings({ ...timing, value: reading }, judged);
    },
  };
}
