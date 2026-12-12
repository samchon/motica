import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanBend,
  IAutoMovieMotionHumanBendLower,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

import { chooseHumanTouchStance } from "../../touch-placement/chooseHumanTouchStance";
import type { BendLowerWristAt } from "../BendLowerWristAt";
import type { IInstant as IBendLowerSolveInstant } from "../bend-lower-solve/IInstant";
import { prepareBendLowerSolve } from "../prepareBendLowerSolve";
import { choose as bendChoose } from "./choose";

/**
 * The lowering that brings a hand within reach of a target: the strategy
 * `choose` gives, solved by `bendLowerSolve`, and for `auto` a squat where
 * the semi-squat cannot reach.
 * Parameter body: The body.
 * Parameter upright: The standing posture lowered.
 * Parameter target: The target.
 * Parameter side: The hand.
 * Parameter strategy: The requested strategy.
 * Parameter reach: How near the shoulder must come to the target, metres; the
 * bend's palm reach when absent.
 * Parameter instant: Action-local time and the event clock when observing an
 * optional balance window on this key.
 * Returns: The solved lowering.
 * When the strategy, and for `auto` the squat after
 * it, cannot reach the target.
 */
export function prepareLowering(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  strategy: IAutoMovieMotionHumanBend.Strategy,
): (
  upright: IAutoMovieMotionHumanPosture,
  target: IAutoMovieVector3,
  reach?: number,
  balance?: IAutoMovieMotionHumanBalance,
  wristAt?: BendLowerWristAt,
  lateralTilt?: number,
  instant?: IBendLowerSolveInstant,
) => ReturnType<ReturnType<typeof prepareBendLowerSolve>> {
  // The solves of the strategies the requested one can choose: all three for
  // `auto`, which stoops or semi-squats and then squats, else the one.
  const solves: Record<
    Exclude<IAutoMovieMotionHumanBend.Strategy, "auto">,
    ReturnType<typeof prepareBendLowerSolve> | undefined
  > = {
    stoop:
      strategy === "auto" || strategy === "stoop"
        ? prepareBendLowerSolve(body, side, "stoop")
        : undefined,
    semiSquat:
      strategy === "auto" || strategy === "semiSquat"
        ? prepareBendLowerSolve(body, side, "semiSquat")
        : undefined,
    squat:
      strategy === "auto" || strategy === "squat"
        ? prepareBendLowerSolve(body, side, "squat")
        : undefined,
  };
  return (
    upright: IAutoMovieMotionHumanPosture,
    target: IAutoMovieVector3,
    reach?: number,
    balance?: IAutoMovieMotionHumanBalance,
    wristAt?: BendLowerWristAt,
    lateralTilt: number = 0,
    instant?: IBendLowerSolveInstant,
  ): ReturnType<ReturnType<typeof prepareBendLowerSolve>> => {
    const chosen: Exclude<IAutoMovieMotionHumanBend.Strategy, "auto"> =
      bendChoose(body, target, strategy);
    // An `auto` semi-squat that cannot reach declares the squat after it
    // (`chooseHumanTouchStance`).
    return chooseHumanTouchStance<
      typeof chosen,
      IAutoMovieMotionHumanBendLower.ISolved
    >({
      candidates:
        strategy === "auto" && chosen === "semiSquat"
          ? ["semiSquat", "squat"]
          : [chosen],
      reach: (
        candidate: typeof chosen,
      ): ReturnType<ReturnType<typeof prepareBendLowerSolve>> =>
        solves[candidate]!(
          upright,
          target,
          reach,
          balance,
          wristAt,
          lateralTilt,
          instant,
        ),
    });
  };
}
