import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanWalkSteps,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFootPitch } from "../foot-support/humanFootPitch";
import { WALK_STEP_FOOT_PUSH } from "../locomotion/WALK_STEP_FOOT_PUSH";
import { prepareWalkRoot } from "../locomotion/prepareWalkRoot";
import { prepareHumanTrunkPosePivot } from "../trunk-pose/prepareHumanTrunkPosePivot";
import { walkFootStanceLanding } from "../walk-foot-contacts/walkFootStanceLanding";
import { type IWalkStepFootScheduled } from "./IWalkStepFootScheduled";
import { type IWalkStepFootStep } from "./IWalkStepFootStep";
import type { IWalkStepsPelvisPelvis } from "./IWalkStepsPelvisPelvis";
import type { IWalkStepsPelvisScope } from "./IWalkStepsPelvisScope";
import { prepareWalkStepFootSchedule } from "./prepareWalkStepFootSchedule";
import { prepareWalkStrideFlying } from "./prepareWalkStrideFlying";
import type { IPlanGaitBob } from "./walk-steps-pelvis/IPlanGaitBob";
import { walkStepFootPushed } from "./walkStepFootPushed";
import { walkStepFootRockers } from "./walkStepFootRockers";

/**
 * A walk's feet and pelvis (`walkSteps.plan`): each footfall's straight push,
 * each foot's scheduled stance from its own footfalls, and the pelvis path,
 * progression with smooth start and stop, sway and bob, read from the plan's
 * input, body, footfalls, path, pace and timing.
 *
 * @param scope What the plan schedules its feet and pelvis from.
 * @returns The first left heel strike, each foot's footfalls and schedule, and
 * the pelvis's path and stride amount.
 */
export function walkStepsPelvis(
  scope: IWalkStepsPelvisScope,
): IWalkStepsPelvisPelvis {
  const {
    input,
    body,
    start,
    path,
    pace,
    flight,
    facing,
    inPlace,
    raised,
    forefoot,
    steps,
    doubleFlight,
    extra,
    yawAt,
    T,
    swing,
    lag,
    first,
    front,
    progress,
    along$,
    faced$,
  }: IWalkStepsPelvisScope = scope;
  // The pelvis: progression with smooth start and stop, sway and bob.
  // It stops over the closing pair of its travel, the footfall that first
  // reaches the arrival and the one that closes up to it; footfalls taken in
  // place after them (`extra`) turn a body already at rest, as an opening
  // turn does before its travel.
  const braking: number = Math.max(0, steps.length - 2 - (extra ?? 0));
  // A flight gait's straight push is its stance's own (`runStance`).
  const pushed: readonly IWalkStepFootStep[] = inPlace
    ? steps
    : walkStepFootPushed(
        steps,
        start,
        yawAt,
        flight?.push ?? WALK_STEP_FOOT_PUSH,
        input.gait?.stiff,
        // A walking step shorter than the full one pushes off less; a flight
        // gait's push is its stance's own.
        flight === undefined
          ? { leg: body.measure.hipHeight, full: input.longest }
          : undefined,
      );
  const gaitBob: IPlanGaitBob | undefined = flight?.bob ?? input.gait?.bob;
  // A cruising stance runs from a heel strike to the same foot's toe-off
  // two steps on: two periods less a swing.
  const typical: number = 2 * T - swing;
  // A raised gait's closing stance lands heel first, a walking stance's
  // rockers at the gait's period (`walkFootStance.landing`).
  const landing: number = walkFootStanceLanding(T);
  const left: IWalkStepFootStep[] = pushed.filter(
    (s: IWalkStepFootStep): boolean => s.side === "left",
  );
  const right: IWalkStepFootStep[] = pushed.filter(
    (s: IWalkStepFootStep): boolean => s.side === "right",
  );
  const firstLeft: number = left[0]!.heelStrike;
  // A gait entered in stride swings the foot in the air from where it is (`walkStride`).
  const flying: ReturnType<typeof prepareWalkStrideFlying> =
    prepareWalkStrideFlying(input.entry, doubleFlight);
  function scheduled(
    side: AutoMovieHumanSide,
    start: IAutoMovieMotionHumanFoot.IPlacement,
    own: readonly IWalkStepFootStep[],
  ): (t: number) => IWalkStepFootScheduled {
    return prepareWalkStepFootSchedule(
      body,
      side,
      start,
      own,
      typical,
      raised,
      inPlace,
      flying(side),
      landing,
      forefoot,
      forefoot ? Math.max(0, -humanFootPitch(input.entry.feet[side].rotation)) : 0,
    );
  }
  const leftFoot: (t: number) => IWalkStepFootScheduled =
    scheduled("left", start.left, left);
  const rightFoot: (t: number) => IWalkStepFootScheduled =
    scheduled("right", start.right, right);
  function foot(
    side: AutoMovieHumanSide,
    t: number,
  ): IWalkStepFootScheduled {
    return side === "left" ? leftFoot(t) : rightFoot(t);
  }
  // The schedule places upright hips, then the posture tilts about them.
  // Undo the entry's tilt about the same pivot before anchoring that schedule.
  const entered: IAutoMovieMotionHumanWalkSteps.IInput["entry"]["posture"] =
    input.entry.posture;
  const startRoot: IAutoMovieVector3 =
    entered.pitch === 0 && entered.roll === 0
      ? entered.root
      : prepareHumanTrunkPosePivot(body)(entered, {
          pitch: -entered.pitch,
          roll: -entered.roll,
        }).root;
  const { root, amount }: Pick<IWalkStepsPelvisPelvis, "root" | "amount"> =
    inPlace
      ? {
          root: (): IAutoMovieVector3 => ({ ...startRoot }),
          amount: (): number => 0,
        }
      : prepareWalkRoot({
          body,
          start: startRoot,
          period: T,
          lag,
          first,
          last: steps[braking + 1]!.heelStrike,
          front,
          swing,
          stop: steps[braking]!.heelStrike,
          firstLeft,
          bob: gaitBob,
          step: pace.stride,
          full: input.longest,
          ...(gaitBob !== undefined || input.travel !== undefined || swing >= T
            ? {}
            : { walkingSpeed: pace.stride / T }),
          progress,
          yaw: yawAt,
          at: (s: number): IAutoMovieVector3 => path.at(s),
          heading:
            facing === undefined
              ? along$
              : (_s: number, point: IAutoMovieVector3, time: number): number =>
                  faced$(point, time),
        });

  // Each foot's rocker hand-overs, the knots its stance pitch is solved at.
  const rockers: Record<AutoMovieHumanSide, number[]> = {
    left: walkStepFootRockers(left, typical, raised, inPlace, landing, forefoot),
    right: walkStepFootRockers(right, typical, raised, inPlace, landing, forefoot),
  };
  return { firstLeft, own: { left, right }, foot, root, amount, rockers };
}
