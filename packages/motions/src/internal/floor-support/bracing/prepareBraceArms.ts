import { AutoMovieEngineMotionSampling } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanArmAngles,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanArmAnglesAngles } from "../../arm-placement/prepareHumanArmAnglesAngles";
import type { IPrior as IGestureHandsPrior } from "../../gesture-vocabulary/phrases/gesture-hands/IPrior";
import { planned as gestureHandsPlanned } from "../../gesture-vocabulary/phrases/gesture-hands/planned";
import { prepareWritten as gestureHandsPrepareWritten } from "../../gesture-vocabulary/phrases/gesture-hands/prepareWritten";
import type { IBraceArms } from "./prepare-brace-arms/IBraceArms";

/** Prepare the arms rising from entry to the set goals and holding there. */
export function prepareBraceArms(
  scope: IBraceArms,
): IAutoMovieResult<ReturnType<typeof gestureHandsPrepareWritten>, IAutoMovieMotionError, null> {
  const { context, body, end, set, bodyAt, requests }: IBraceArms = scope;
  const entryArms: Record<
    AutoMovieHumanSide,
    IAutoMovieMotionHumanArmAngles.IAngles
  > = {
    left: prepareHumanArmAnglesAngles("left")(context.entry.pose),
    right: prepareHumanArmAnglesAngles("right")(context.entry.pose),
  };
  const {
    share,
  }: ReturnType<typeof AutoMovieEngineMotionSampling.prepareMinimumJerk> =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  function envelope(t: number): number {
    return share(t / set);
  }
  const planned: ReturnType<typeof gestureHandsPlanned> =
    gestureHandsPlanned(
      body,
      { start: 0, ready: set, relax: end, end },
      [
        { side: "left", begin: entryArms.left, rest: entryArms.left },
        { side: "right", begin: entryArms.right, rest: entryArms.right },
      ],
      (t: number): IGestureHandsPrior => {
        const posture: IAutoMovieMotionHumanPosture = bodyAt(t);
        return {
          posture,
          requests: requests(posture),
          envelope: envelope(t),
        };
      },
      envelope,
    );

  return planned.success
    ? { ...planned, value: gestureHandsPrepareWritten(["left", "right"], planned.value) }
    : planned;
}
