import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineRomTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieHumanLimbReference,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionClock,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
  IAutoMovieMotionHumanResolveHumanPosture,
  IAutoMovieMotionHumanStagger,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  HUMAN_ARM_TRAJECTORY_STEP,
} from "../../../arm-trajectory/HUMAN_ARM_TRAJECTORY_STEP";
import {
  HUMAN_ARM_TRAJECTORY_TOLERANCE,
} from "../../../body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import {
  prepareResolveHumanPosture,
} from "../../../body-kinematics/prepareResolveHumanPosture";
import {
  prepareHumanLimbReference,
} from "../../../mobility-aids/crutches/prepareHumanLimbReference";
import { composeMotionHumanAction } from "../../../phase-clock/composeMotionHumanAction";
import { withContactWarnings } from "../../../partner-contact/withContactWarnings";
import { motionClock } from "../../../phase-clock/motionClock";
import type {
  IPrepareHumanKnotTrajectoryTrajectory,
} from "../../../posture-curves/IPrepareHumanKnotTrajectoryTrajectory";
import { prepareHumanAdaptiveKnots } from "../../../posture-curves/prepareHumanAdaptiveKnots";
import { humanBaseStill } from "../../../stance-preparation/humanBaseStill";
import type { StaggerFeet } from "../StaggerFeet";
import { humanTimingSeconds } from "../humanTimingSeconds";
import { prepareStaggerArms } from "../prepareStaggerArms";
import { prepareStaggerResolved } from "../prepareStaggerResolved";
import { prepareStaggerRocking } from "../prepareStaggerRocking";
import { STAGGER_REACTION } from "../stagger-bounds/STAGGER_REACTION";
import { prepareStaggerFeet } from "../stagger-feet/prepareStaggerFeet";
import type { IStaggerRecovery } from "../stagger-recover/IStaggerRecovery";
import type { StaggerFixedEntry } from "../stagger-recovery/StaggerFixedEntry";
import type { IStaggerResolvedReader } from "../stagger-resolved/IStaggerResolvedReader";
import { staggerContacts } from "../staggerContacts";
import { staggerShift } from "../staggerShift";

/**
 * Plan the steps, catch and settling of an admitted stagger recovery.
 *
 * @param context The action's context.
 * @param recovery The recovery that catches the push.
 * @param fixed The entry geometry the recovery was laid from.
 * @returns The plan.
 */
export function planRecoveredStagger(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStagger.IParams>,
  recovery: IStaggerRecovery,
  fixed: StaggerFixedEntry,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, IAutoMovieMotionHumanActionPlan | null> {
  const warnings: IAutoMovieMotionError[] = [];
  const body: IAutoMovieMotionHumanActionContext["body"] = context.body;
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;

  // The first step's landing, the instant the clock names the catch by.
  const swing: number = recovery.steps[0]!.land;
  const clock: IAutoMovieMotionClock = motionClock(recovery.settled, [
    { name: "tipped", time: 0.5 * swing },
    { name: "caught", time: swing },
    { name: "stroke", time: swing },
    { name: "relax", time: swing },
  ]);
  const duration: number = clock.end;
  const prepareFeet: ReturnType<typeof prepareStaggerFeet> =
    prepareStaggerFeet(body, context.entry, recovery, fixed.bend);
  const unshifted: StaggerFeet = prepareFeet();
  const settledEntry: number = unshifted.settle(0, unshifted.standing(0)).root
    .y;
  const reaction: number = humanTimingSeconds(STAGGER_REACTION);
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const base: IAutoMovieMotionHumanActionPlan = humanBaseStill(duration, {
    root: entry.root,
    yaw: entry.yaw,
    pitch: entry.pitch,
    roll: entry.roll,
    joints: entry.joints,
    limbs: {},
  });
  const rock: ReturnType<typeof prepareStaggerRocking> =
    prepareStaggerRocking(body, context.entry, recovery);
  const armsOf: ReturnType<typeof prepareStaggerArms> =
    prepareStaggerArms(body, context.entry, recovery, duration);

  // The plan under the root's level shift at a second (`residual` below), the
  // feet prepared under the same shift (`StaggerFeet.prepare`), each step's
  // landing reference and the arms' carriage read so far.
  function compose(
    shiftAt: (t: number) => IAutoMovieVector3,
    feet: StaggerFeet,
    rocking: ReturnType<typeof rock>,
    carriage: ((t: number) => readonly number[]) | undefined,
  ): ReturnType<typeof composeMotionHumanAction> {
    const legs: IAutoMovieMotionHumanPrimitive = {
      channels: ["root", "trunk", "leftLeg", "rightLeg"],
      start: 0,
      end: duration,
      write: (
        posture: IAutoMovieMotionHumanPosture,
        t: number,
        _before?: IAutoMovieMotionHumanPrimitive.Reader,
        _projection?: IAutoMovieMotionHumanPosture.Projection,
      ): IAutoMovieMotionHumanPosture => {
        if (t <= 0) return entry;
        // The root carries the plan-time residual of the displayed centre of
        // mass from the pendulum's trajectory (`shiftAt`), and the
        // pelvis is settled where that puts it, under the trunk's tilt: the
        // legs are fitted to the hips the pose shows.
        const reacting: number = share(t / reaction);
        const shift: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
          shiftAt(t),
          reacting,
        );
        const solved: ReturnType<StaggerFeet["solve"]> = feet.solve(
          t,
          shift,
        );
        const settled: ReturnType<StaggerFeet["solve"]>["settled"] =
          solved.settled;
        const root: IAutoMovieVector3 =
          reacting === 1
            ? settled.root
            : {
                ...settled.root,
                y:
                  settled.root.y +
                  (entry.root.y - settledEntry) * (1 - reacting),
              };
        return rocking({ posture, solved, root, t, reacting });
      },
    };
    // Both arms abduct from the entry's angles as balance reactions and come
    // down as the body settles, each let out further where it would pass
    // into the body by its plan-time carriage (`carriage`, `staggerArms`).
    const arms: IAutoMovieMotionHumanPrimitive = armsOf(carriage);
    const result: ReturnType<typeof composeMotionHumanAction> = composeMotionHumanAction({
      base,
      clock,
      primitives: [legs, arms],
    });
    if (!result.success) return withContactWarnings(result, { warnings });
    warnings.push(...(result.warnings ?? []));
    return result;
  }
  const none = (): IAutoMovieVector3 => ({ x: 0, y: 0, z: 0 });
  const withoutLandings: ReturnType<typeof rock> = rock([]);
  const early: ReturnType<typeof compose> = compose(
    none,
    unshifted,
    withoutLandings,
    undefined,
  );

  if (!early.success) return early;
  // Each arm's let-out from the body (`HumanArmSwing.carriage`, the gait's
  // own clearance), read at plan time against the plan's own posture (its
  // dropped pelvis and swinging thighs) at knots AutoKnots places (Vitenti et
  // al. 2024, arXiv:2412.13423; `prepareHumanAdaptiveKnots`) to the
  // solver's own angular resolution (`AutoMovieEngineRomTolerance`); no pose query fits an
  // arm.
  const resolved: IStaggerResolvedReader = prepareStaggerResolved(body);
  const frames: number = Math.ceil(duration / HUMAN_ARM_TRAJECTORY_STEP) + 1;
  // The sampler reads its samples in order, and each one starts its fits from
  // the seeds of the one before.
  let before: ReturnType<typeof resolved.carriage>["seeds"] | undefined;
  const knots: IPrepareHumanKnotTrajectoryTrajectory =
    prepareHumanAdaptiveKnots({
      start: 0,
      end: duration,
      evaluate: (t: number): readonly number[] => {
        const read: ReturnType<typeof resolved.carriage> =
          resolved.carriage(early.value.posture(t), before);
        before = read.seeds;
        return [read.need.left, read.need.right];
      },
      tolerance: { kind: "absolute", absolute: AutoMovieEngineRomTolerance },
      maxKnots: frames,
    }).trajectory;
  const carriage = (t: number): readonly number[] =>
    knots.position(Math.min(duration, Math.max(0, t)));

  // The displayed centre of mass kept on the pendulum's trajectory: the
  // residual of the displayed posture's centre of mass
  // (`HumanBalance.centre`) from the trajectory's horizontal point is added to
  // the root, as the fixed point of the per-frame centre of mass correction
  // (Phillips and Badler 1991): the legs stand planted while the rest of the
  // body follows the root, so each step leaves the planted legs' share of
  // the residual, and the shift is the sum of that series, read from the
  // residual with no shift and the one its shift leaves (`staggerShift`).
  // Each residual is read at knots AutoKnots places to the arm solver's own
  // millimetre (`HUMAN_ARM_TRAJECTORY_TOLERANCE`).
  function residual(
    composed: IAutoMovieMotionHumanActionPlan,
  ): (t: number) => IAutoMovieVector3 {
    const trajectory: IPrepareHumanKnotTrajectoryTrajectory =
      prepareHumanAdaptiveKnots({
        start: 0,
        end: duration,
        evaluate: (t: number): readonly number[] => {
          const shown: IAutoMovieVector3 = resolved.centre(composed.posture(t));
          const travel: IAutoMovieVector3 = recovery.trajectory(t);
          return [
            recovery.centre.x + travel.x - shown.x,
            recovery.centre.z + travel.z - shown.z,
          ];
        },
        tolerance: {
          kind: "absolute",
          absolute: HUMAN_ARM_TRAJECTORY_TOLERANCE / 1000,
        },
        maxKnots: frames,
      }).trajectory;
    return (t: number): IAutoMovieVector3 => {
      const [x, z]: number[] = trajectory.position(
        Math.min(duration, Math.max(0, t)),
      );
      return { x: x!, y: 0, z: z! };
    };
  }
  const initial: ReturnType<typeof compose> = compose(none, unshifted, withoutLandings, carriage);
  if (!initial.success) return initial;
  const first: (t: number) => IAutoMovieVector3 = residual(initial.value);
  const corrected: ReturnType<typeof compose> = compose(first, prepareFeet(first), withoutLandings, carriage);
  if (!corrected.success) return corrected;
  const second: (t: number) => IAutoMovieVector3 = residual(corrected.value);
  const shiftAt = (t: number): IAutoMovieVector3 =>
    staggerShift(first(t), second(t));
  const feet: StaggerFeet = prepareFeet(shiftAt);
  const solveLanding = {
    left: prepareResolveHumanPosture(body, ["leftLowerLeg", "leftFoot"]),
    right: prepareResolveHumanPosture(body, ["rightLowerLeg", "rightFoot"]),
  };
  const referenceOf = {
    left: prepareHumanLimbReference("leftLeg"),
    right: prepareHumanLimbReference("rightLeg"),
  };

  // A crossing leg may have two almost equal swivels; use the touchdown
  // solution through the approach and the ensuing stance. One scoped fit
  // per landing determines the branch with no previous-frame dependency.
  // Each step's posture is read with the references of the steps before it.
  const landing: IAutoMovieHumanLimbReference[] = [];
  for (const step of recovery.steps) {
    const reached: ReturnType<typeof compose> = compose(shiftAt, feet, rock(landing.slice()), carriage);
    if (!reached.success) return reached;
    const key: "leftLeg" | "rightLeg" = step.side === "left" ? "leftLeg" : "rightLeg";
    const read: IAutoMovieMotionHumanActionPlan.Read =
      reached.value.preparePosture?.(["root", "trunk", key]) ?? reached.value.posture;
    const posture: IAutoMovieMotionHumanPosture = read(step.land);
    const solved: IAutoMovieMotionHumanResolveHumanPosture.ISeeded = solveLanding[step.side](posture);
    landing.push(referenceOf[step.side](solved.pose));
  }
  const composed: ReturnType<typeof compose> = compose(
    shiftAt,
    feet,
    rock(landing),
    carriage,
  );
  if (!composed.success) return composed;
  const contacts: IAutoMovieMotionHumanContactWindow[] = staggerContacts(
    recovery,
    duration,
  );
  const value: IAutoMovieMotionHumanActionPlan = {
    ...composed.value,
    contacts,
    physicalWindow: { start: 0, end: recovery.settled },
  };
  return warnings.length === 0 ? { success: true, value } : { success: true, value, warnings };
}
