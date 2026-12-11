import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { AutoMovieEngineAir, AutoMovieEngineGravity } from "@automovie/engine";
import type {
  IAutoMovieBallisticSolution,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanHeld,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { prepareHumanCustodyRebound } from "../prop-custody/prepareHumanCustodyRebound";
import type { IPlannedAim } from "./IPlannedAim";
import type { IReleased } from "./IReleased";
import { prepareAimed } from "./prepareAimed";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The release velocity a launch's aim asks, from the release point read on
 * the composed posture: a parabola through a target at a flight time, angle
 * or speed, a stated velocity, or a single bounce back into the hand.
 * A rebound uses the same prepared attachment at its own return second.
 */
export function prepareReleased<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  heldFrame: ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>,
  aim: IAutoMovieMotionHumanCustody.IAim<Instant>,
  restitution: number | undefined,
): (release: IReleased) => IAutoMovieResult<IPlannedAim, IAutoMovieMotionError, null> {
  if (aim.type === "speed") {
    const speed: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("aim.speed", aim.speed, {
      kind: "range", minimum: 0, maximum: null, unit: "m/s", open: "minimum",
    });
    if (!speed.success) return () => speed;
    return (release: IReleased): IAutoMovieResult<IPlannedAim, IAutoMovieMotionError, null> => {
      const solution: IAutoMovieBallisticSolution | null =
        AutoMovieEngineAir.prepareSolveBallisticLaunch(
          release.point,
          speed.value,
          AutoMovieEngineGravity.DOWN,
          aim.arc === "high" ? "high" : "direct",
        )(aim.point);
      if (solution === null)
        return refuseHumanMotion({
          kind: "reach",
          axis: "target",
          value: aim.point,
          reason: "the prop cannot reach this point at the stated speed",
          fix: "aim at a closer point or raise the release speed",
        }, context.offset + release.time, release.point);
      return { ...speed, value: { velocity: solution.velocity, aim } };
    };
  }
  if (aim.type !== "rebound") {
    const aimed: ReturnType<typeof prepareAimed> = prepareAimed(context, aim);
    return (release: IReleased): IAutoMovieResult<IPlannedAim, IAutoMovieMotionError, null> =>
      aimed(release.time, release.point, release.shift);
  }
  const surface: typeof heldFrame | undefined =
    aim.surface === undefined
      ? undefined
      : AutoMovieMotionHumanFrame.prepareAt(context, { target: aim.surface });
  return (release: IReleased): IAutoMovieResult<IPlannedAim, IAutoMovieMotionError, null> => {
    const returned: ReturnType<typeof heldFrame> = heldFrame(release.back!);
    if (!returned.success) return returned;
    const hand: IAutoMovieVector3 = returned.value.position;
    const ground: ReturnType<typeof heldFrame> = (
      surface ?? AutoMovieMotionHumanFrame.prepareAt(context, {
        target: { type: "surface", under: release.point },
      })
    )(release.time);
    if (!ground.success) return withContactWarnings(ground, returned);
    const floor: number = ground.value.position.y;
    const velocity: IAutoMovieVector3 | undefined =
      prepareHumanCustodyRebound(
        floor,
        restitution!,
        AutoMovieEngineGravity.STANDARD,
        release.ball,
      )(release.point, hand, release.back! - release.time);
    if (velocity === undefined)
      return withContactWarnings(refuseHumanMotion({
        kind: "reach",
        axis: "aim.at",
        value: release.back!,
        reason:
          "the release point or the hand is not above the surface the prop bounces on",
        fix: "release and take the prop back above the surface",
      }, context.offset + release.back!, hand), returned, ground);
    const returning: IAutoMovieMotionHumanHeld.IHeld | undefined = release.returning;
    const value: IPlannedAim = {
      velocity,
      ...(returning === undefined ? {} : {
        rebound: {
          time: release.back!,
          side: returning.side,
          grip: returning.frame,
          floor,
          restitution: restitution!,
        },
      }),
    };
    return withContactWarnings({ ...ground, value }, returned);
  };
}
