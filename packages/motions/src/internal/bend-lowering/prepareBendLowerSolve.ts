import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanBendLower,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanBalanceSupport } from "../balance-reading/prepareHumanBalanceSupport";
import { humanFrameForward } from "../floor-support/crawl/humanFrameForward";
import type { SupportOffset as HumanPhysicsSupportOffset } from "../law/human-physics/SupportOffset";
import { prepare as humanPhysicsPrepare } from "../law/human-physics/prepare";
import { prepareSupportOffset } from "../law/human-physics/prepareSupportOffset";
import { prepareWeightAt } from "../law/human-physics/prepareWeightAt";
import { BEND_LOWER_STOOP_BACK } from "./BEND_LOWER_STOOP_BACK";
import type { BendLowerWristAt } from "./BendLowerWristAt";
import type { IInstant as IBendLowerSolveInstant } from "./bend-lower-solve/IInstant";
import { prepareBendLowerLower } from "./prepareBendLowerLower";
import { prepareBendLowerPitch } from "./prepareBendLowerPitch";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Find the least inclination whose moving shoulder reaches the wrist. A
 * low-level query describes one key; a caller observing it as part of a longer
 * action supplies the action's clock and local second. A free key follows the
 * measured stoop retreat or the squat's anchored leg geometry.
 * Parameter balance: Optional sagittal hip shift. Its weight scales only the
 * missing support displacement at the selected posture.
 * Parameter instant: Action clock for the queried key. The standalone key's start
 * and end coincide at zero when absent.
 */
export function prepareBendLowerSolve(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  strategy: IAutoMovieMotionHumanBendLower.ISolved["strategy"],
): (
  upright: IAutoMovieMotionHumanPosture,
  target: IAutoMovieVector3,
  reach?: number,
  balance?: IAutoMovieMotionHumanBalance,
  wristAt?: BendLowerWristAt,
  lateral?: number,
  instant?: IBendLowerSolveInstant,
) => IAutoMovieResult<IAutoMovieMotionHumanBendLower.ISolved, IAutoMovieMotionError, null> {
  const pitch: ReturnType<typeof prepareBendLowerPitch> =
    prepareBendLowerPitch(body, side, strategy);
  const back: number =
    strategy === "stoop" ? BEND_LOWER_STOOP_BACK * body.measure.stature : 0;
  const lowerTo: ReturnType<typeof prepareBendLowerLower> =
    prepareBendLowerLower(body, strategy);
  const supportOf: ReturnType<typeof prepareHumanBalanceSupport> =
    prepareHumanBalanceSupport(body);
  const supportOffset: ReturnType<typeof prepareSupportOffset> =
    prepareSupportOffset();
  return (
    upright: IAutoMovieMotionHumanPosture,
    target: IAutoMovieVector3,
    reach?: number,
    balance?: IAutoMovieMotionHumanBalance,
    wristAt?: BendLowerWristAt,
    lateral: number = 0,
    instant?: IBendLowerSolveInstant,
  ): IAutoMovieResult<IAutoMovieMotionHumanBendLower.ISolved, IAutoMovieMotionError, null> => {
    let lean: number = back;
    const first: ReturnType<typeof pitch> = pitch(upright, target, lean, reach, wristAt, lateral);
    if (!first.success) return first;
    const deg: number = first.value;
    if (balance === undefined) return { success: true, value: { strategy, lean, pitch: deg } };
    const window: IAutoMovieMotionHumanBalance.Window = humanPhysicsPrepare(
      { balance },
      {},
      instant?.start ?? 0,
      instant?.timing ?? { end: 0, events: [] },
      instant?.instant,
    );
    const weight: number = prepareWeightAt(window)(instant?.seconds ?? 0);
    if (window === null || weight === 0) return { success: true, value: { strategy, lean, pitch: deg } };
    if (window.by !== "hips")
      return refuseHumanMotion({
        kind: "parameter",
        axis: "balance.by",
        value: window.by,
        reason:
          "a lowering key represents the hips' retreat along the standing heading",
        fix: "give hips for balance.by",
      });
    const sine: number = Math.sin((deg * Math.PI) / 180);
    const key: IAutoMovieMotionHumanPosture = lowerTo(
      upright,
      deg,
      1,
      lean * sine,
      lateral,
    );
    const support: IAutoMovieMotionHumanBalance.ISupport = supportOf(key);
    const shift: HumanPhysicsSupportOffset = supportOffset(
      support,
      humanFrameForward(key.yaw),
    );
    if (sine !== 0 && shift !== null && shift !== 0) {
      lean -= (weight * shift) / sine;
      const shifted: ReturnType<typeof pitch> = pitch(upright, target, lean, reach, wristAt, lateral);
      if (!shifted.success) return shifted;
      return { success: true, value: { strategy, lean, pitch: shifted.value } };
    }
    return { success: true, value: { strategy, lean, pitch: deg } };
  };
}
