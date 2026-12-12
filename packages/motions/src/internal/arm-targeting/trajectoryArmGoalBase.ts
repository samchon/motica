import type {
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanArmPlanned,
  IAutoMovieMotionHumanEvaluation,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import { HUMAN_CHANNEL_ORDER } from "../action-channels/HUMAN_CHANNEL_ORDER";
import type { readPreparedHumanPlan } from "../action-preparation/readPreparedHumanPlan";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanArmObservationLimbs } from "../arm-observation/prepareHumanArmObservationLimbs";
import type { ITrajectoryArmGoalArm } from "./ITrajectoryArmGoalArm";
import type { ITrajectoryArmGoalBaseScope } from "./ITrajectoryArmGoalBaseScope";
import type { ITrajectoryArmGoalEndings } from "./ITrajectoryArmGoalEndings";
import type { TrajectoryArmGoalLimb } from "./TrajectoryArmGoalLimb";
import { prepareTrajectoryArmGoalBaseEnded } from "./prepareTrajectoryArmGoalBaseEnded";

/**
 * The base a traced plan is composed on (`trajectoryArmGoal`): the plan with each
 * traced arm's goal left out over its span, the plan's own arm before it, and
 * after it the angles its trajectory ended with or the arm the trajectory returns it
 * to; once laid, a second where every traced arm is on its trajectory asks the law
 * for every channel but those arms. Read from the trajectory's props, plan, arms,
 * kept and returned angles, posture reader, and whether and how it is laid.
 * Parameter scope: What the trajectory builds its base from.
 * Returns: The base plan.
 */
export function trajectoryArmGoalBase(
  scope: ITrajectoryArmGoalBaseScope,
): IAutoMovieMotionHumanActionPlan {
  const {
    props,
    plan,
    endingOwner,
    returned,
    laid,
    composed,
  }: ITrajectoryArmGoalBaseScope = scope;
  const keeps: boolean = props.after === "angles";
  const base: IAutoMovieMotionHumanActionPlan | undefined = props.base;
  const arms: readonly IArm[] = scope.arms.map(
    (arm: ITrajectoryArmGoalArm, a: number): IArm => {
      const span: IAutoMovieMotionHumanArmPlanned.ISpan =
        arm.span ?? props.span;
      return {
        limb: arm.side === "left" ? "leftArm" : "rightArm",
        tracked: arm.tracked === true,
        start: span.start,
        end: span.end,
        without: prepareHumanArmObservationLimbs(arm.side),
        ended: prepareTrajectoryArmGoalBaseEnded(arm.side),
        returned: returned[a]!,
      };
    },
  );
  // Once laid, an arm on its trajectory (`AutoMovieMotionHumanArmCarry.carried`
  // writes the planned trajectory there, not tracking a live goal) reads no
  // goal. The base removes such arms from the requested channels while their
  // trajectories supply them, so the law can skip their goal reads.
  function prepareRead(
    source: IAutoMovieMotionHumanActionPlan,
    channels?: readonly AutoMovieMotionHumanChannel[],
  ): IAutoMovieMotionHumanActionPlan.Read {
    const selected: readonly AutoMovieMotionHumanChannel[] =
      channels ?? HUMAN_CHANNEL_ORDER;
    const requested: readonly [number, IArm][] = Array.from(
      arms.entries(),
    ).filter(([, arm]): boolean => selected.includes(arm.limb));
    const full: IAutoMovieMotionHumanActionPlan.Read =
      source.posture.bind(source);
    function prepare(selected: readonly AutoMovieMotionHumanChannel[]): IAutoMovieMotionHumanActionPlan.Read {
      return source.preparePosture?.(selected) ?? full;
    }
    const all: IAutoMovieMotionHumanActionPlan.Read =
      channels === undefined ? full : prepare(selected);
    if (requested.length === 0) return all;
    const left: boolean = requested.some(
      ([, arm]) => arm.limb === "leftArm" && !arm.tracked,
    );
    const right: boolean = requested.some(
      ([, arm]) => arm.limb === "rightArm" && !arm.tracked,
    );
    function demand(t: number): "all" | "unleft" | "unright" | "neither" {
      if (!laid()) return "all";
      let left: boolean = false;
      let right: boolean = false;
      for (const [, arm] of requested) {
        if (t < arm.start) continue;
        if (!arm.tracked && (t < arm.end || keeps)) {
          if (arm.limb === "leftArm") left = true;
          else right = true;
        }
        // A tracked arm still needs its live goal during its hold.
        else if (t < arm.end) return "all";
      }
      if (left) return right ? "neither" : "unleft";
      return right ? "unright" : "all";
    }
    const readers: Readonly<
      Record<ReturnType<typeof demand>, IAutoMovieMotionHumanActionPlan.Read>
    > = {
      all,
      unleft: left ? prepare(without(selected, "leftArm")) : all,
      unright: right ? prepare(without(selected, "rightArm")) : all,
      neither: left && right
        ? prepare(without(selected, "leftArm", "rightArm"))
        : all,
    };
    return (
      t: number,
      projection?: IAutoMovieMotionHumanPosture.Projection,
      evaluation?: IAutoMovieMotionHumanEvaluation,
    ): IAutoMovieMotionHumanPosture => {
      // A law whose goal reads another performer gives its posture without
      // the traced goals (`base`), so laying the trajectory never evaluates the
      // live goal, and the other performer is read only as `perceived` says.
      const posture: IAutoMovieMotionHumanPosture =
        readers[demand(t)](t, projection, evaluation);
      let limbs: IAutoMovieMotionHumanPosture["limbs"] = posture.limbs;
      let joints: IAutoMovieMotionHumanPosture["joints"] = posture.joints;
      const endings: ITrajectoryArmGoalEndings | undefined =
        evaluation?.loan?.owner === endingOwner
          ? (evaluation.loan as ITrajectoryArmGoalEndings)
          : undefined;
      for (const [a, arm] of requested) {
        // Before its trajectory the arm is the plan's own: its goal stays, so a
        // trajectory that starts after the action does takes over from the arm
        // the plan shows, never from a frozen rest.
        if (t < arm.start) continue;
        if (t <= arm.end) {
          limbs = arm.without(limbs);
          continue;
        }

        // After its trajectory the arm keeps the angles the trajectory ended with,
        // carried by the body as it moves on (`after: "angles"`), or is the
        // plan's own again, its goal fitted on the body as it moves on from
        // the arm the trajectory ended on: the posture's arm joints carry that
        // arm, so the fit and the display's trajectory of the goal both continue
        // its swivel and branch (Tolani, Goswami and Badler 2000: the
        // feasible swivel nearest the previous solution), never another
        // elbow side for the same goal at the seam.
        if (keeps) limbs = arm.without(limbs);
        // Before the composition is laid, another arm of the group whose span
        // runs on is planned on this base past this arm's end: the arm then
        // stands where its trajectory returns it, the plan's own arm at the span's
        // end (`returned`, its `back`). Once laid, the angles the trajectory ended
        // with, which the plan's preparation lends; a read before that
        // reads them off the composition.
        const angles: IAutoMovieMotionHumanPosture["joints"] = laid()
          ? (endings?.read(a) ?? arm.ended(composed().posture(arm.end)))
          : arm.returned;
        joints = { ...joints, ...angles };
      }
      return { ...posture, limbs, joints };
    };
  }
  const { prepare, preparePosture: _preparePosture, ...motion } = plan;
  const original: IAutoMovieMotionHumanActionPlan = base ?? plan;
  return {
    ...motion,
    goals: plan,
    ...(base?.armChoices === undefined ? {} : { armChoices: base.armChoices }),
    posture: prepareRead(original),
    preparePosture: (channels) => prepareRead(original, channels),
    ...(prepare === undefined && base?.prepare === undefined
      ? {}
      : {
          prepare: (): ReturnType<typeof readPreparedHumanPlan> => {
            const preceding: ReturnType<typeof readPreparedHumanPlan> | undefined =
              base?.prepare?.();
            if (preceding?.success === false) return preceding;
            const prepared: ReturnType<typeof readPreparedHumanPlan> | undefined =
              preceding?.value.goals === undefined ? prepare?.call(plan) : undefined;
            if (prepared?.success === false) return withContactWarnings(prepared, preceding);
            const goals: IAutoMovieMotionHumanActionPlan =
              preceding?.value.goals ?? prepared?.value ?? plan;
            const source: IAutoMovieMotionHumanActionPlan =
              preceding?.value ?? base ?? goals;
            const value: IAutoMovieMotionHumanActionPlan = {
              ...motion,
              contacts: goals.contacts,
              goals,
              ...(source.armChoices === undefined
                ? {}
                : { armChoices: source.armChoices }),
              posture: prepareRead(source),
              preparePosture: (channels) => prepareRead(source, channels),
            };
            return withContactWarnings({ success: true, value }, preceding, prepared);
          },
        }),
  };
}

/**
 * One traced arm.
 */
interface IArm {
  /**
   * Its limb.
   */
  limb: TrajectoryArmGoalLimb;

  /**
   * Whether it follows a live goal on its hold.
   */
  tracked: boolean;

  /**
   * The second its trajectory starts.
   */
  start: number;

  /**
   * The second its trajectory ends.
   */
  end: number;

  /**
   * A posture's goals without its own.
   */
  without: ReturnType<typeof prepareHumanArmObservationLimbs>;

  /**
   * Its joints in a posture.
   */
  ended: ReturnType<typeof prepareTrajectoryArmGoalBaseEnded>;

  /**
   * Its angles where its trajectory is to end, before the composition is laid.
   */
  returned: IAutoMovieMotionHumanPosture["joints"];
}

/**
 * Every channel but the given arms.
 */
function without(
  channels: readonly AutoMovieMotionHumanChannel[],
  ...limbs: readonly TrajectoryArmGoalLimb[]
): readonly AutoMovieMotionHumanChannel[] {
  return channels.filter(
    (channel: AutoMovieMotionHumanChannel): boolean =>
      !limbs.some((limb: TrajectoryArmGoalLimb): boolean => limb === channel),
  );
}
