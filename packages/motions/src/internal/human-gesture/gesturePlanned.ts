import type {
  AutoMovieHumanSide,
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanArmAngles,
  IAutoMovieMotionHumanArmTarget,
  IAutoMovieMotionHumanArmTrajectory,
  IAutoMovieMotionHumanEvaluation,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_CHANNEL_ORDER } from "../action-channels/HUMAN_CHANNEL_ORDER";
import { humanArmPlannedTogether } from "../arm-pose-planning/humanArmPlannedTogether";
import { prepareHandGoals } from "../arm-targeting/prepareHandGoals";
import { prepareHumanArmJointCarry } from "../arm-trajectory/prepareHumanArmJointCarry";
import type { IHandRead as IGestureHandsHandRead } from "../gesture-vocabulary/phrases/gesture-hands/IHandRead";
import type { IMovingArm as IGestureHandsMovingArm } from "../gesture-vocabulary/phrases/gesture-hands/IMovingArm";
import type { IPrior as IGestureHandsPrior } from "../gesture-vocabulary/phrases/gesture-hands/IPrior";
import { planned as gestureHandsPlanned } from "../gesture-vocabulary/phrases/gesture-hands/planned";
import { prepareWritten as gestureHandsPrepareWritten } from "../gesture-vocabulary/phrases/gesture-hands/prepareWritten";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { declared as humanPhysicsDeclared } from "../law/human-physics/declared";
import { humanTrunkPoseBow } from "../trunk-pose/humanTrunkPoseBow";
import type { IGesturePlanningScope } from "./IGesturePlanningScope";
import type { IPreparedGesturePlan } from "./IPreparedGesturePlan";
import { prepareAdd as gestureJointsPrepareAdd } from "./gesture-joints/prepareAdd";
import { prepareGestureCurl } from "./prepareGestureCurl";

/**
 * The gesture stroke's prepared posture: the envelope that rises in the
 * preparation and falls in the retraction, a bow's pitch about the hips, the
 * posture before the arms with the head, shoulder and trunk angles and each
 * moving hand's request, the arms planned over the whole gesture as one
 * trajectory. Read from the prepared stroke's
 * context, Effort, phases, base and moving hands.
 *
 * @param scope What the gesture's plan is built from.
 * @returns The plan.
 */
export function gesturePlanned(
  scope: IGesturePlanningScope,
): IAutoMovieResult<IPreparedGesturePlan, IAutoMovieMotionError, null> {
  const {
    context,
    p,
    body,
    mods,
    cycles,
    depth,
    sides,
    at0,
    moving,
    input,
    phases,
    stretches,
    events,
    variations,
    window,
    base,
    direct,
    claimed,
    layered,
  }: IGesturePlanningScope = scope;
  const duration: number = phases.end;
  const prepare: number = phases.time("strokeStart");
  const retractAt: number = phases.time("retract");
  const rising: (t: number) => number = phases.ratio("prepare", "strokeStart");
  const falling: (t: number) => number = phases.ratio("retract", "end");
  const stroking: (t: number) => number = phases.linear(
    "strokeStart",
    "strokeEnd",
  );
  function weight(t: number): number {
    return t < prepare ? rising(t) : t <= retractAt ? 1 : 1 - falling(t);
  }

  // A bow: the trunk pitched about the hips by the transport's share of its
  // depth, the hips moved back by the balance shift solved at the deepest
  // pitch and scaled by the pitch's sine in between (`humanTrunkPoseBow`).
  const bow: ReturnType<typeof humanTrunkPoseBow> | undefined =
    p.kind === "bow"
      ? humanTrunkPoseBow(
          {
            body,
            standing: at0,
            peak: depth * mods.extent,
            start: 0,
            end: duration,
            weight,
          },
          window,
        )
      : undefined;
  if (bow?.success === false) return bow;
  const bowing: IAutoMovieMotionHumanPrimitive | undefined = bow?.value;
  // What the kind, the cycles and the extent fix, once.
  const add: ReturnType<typeof gestureJointsPrepareAdd> | undefined =
    direct.length === 0
      ? undefined
      : gestureJointsPrepareAdd(p.kind, cycles, mods.extent);
  const curl: ReturnType<typeof prepareGestureCurl> =
    prepareGestureCurl(p.kind, cycles);
  const goals: ReturnType<typeof prepareHandGoals> = prepareHandGoals(
    body,
    sides,
  );
  // Endpoint playback must not perform another live lookup. The initial
  // target was measured for transport before the clock was bound.
  const terminal: ReturnType<NonNullable<typeof scope.aim>> | undefined =
    moving.length === 0 ? undefined : scope.aim?.(context.offset + duration);
  if (terminal?.success === false) return withContactWarnings(terminal, bow);
  const finalPoint: IAutoMovieVector3 | undefined = terminal?.value.point;
  const warnings: IAutoMovieMotionError[] = [...(bow?.warnings ?? []), ...(terminal?.warnings ?? [])];
  const errors: IAutoMovieMotionError[] = [];
  const opened: ReturnType<NonNullable<typeof base.observe>> | undefined =
    base.observe?.(0);
  if (opened?.success === false) return withContactWarnings(opened, bow, terminal);
  warnings.push(...(opened?.warnings ?? []));
  const closed: ReturnType<NonNullable<typeof base.observe>> | undefined =
    base.observe?.(duration);
  if (closed?.success === false) return withContactWarnings(closed, bow, terminal, opened);
  warnings.push(...(closed?.warnings ?? []));
  function target(t: number): IAutoMovieVector3 | undefined {
    if (scope.aim === undefined || t === 0) return undefined;
    if (t === duration) return finalPoint;
    if (errors.length !== 0) return undefined;
    const observed: ReturnType<typeof scope.aim> = scope.aim(context.offset + t);
    warnings.push(...(observed.warnings ?? []));
    if (observed.success) return observed.value.point;
    // Finish the synchronous arm trial at the admitted entry point. None
    // of this trial's tracks or cues can be published after a failed read.
    errors.push(...observed.errors);
    return undefined;
  }
  function prior(
    t: number,
    geometry: boolean = true,
    projection?: IAutoMovieMotionHumanPosture.Projection,
    evaluation?: IAutoMovieMotionHumanEvaluation,
    observed?: IAutoMovieMotionHumanPosture,
  ): IGestureHandsPrior {
    const envelope: number = weight(t);
    const u: number = stroking(t);
    let posture: IAutoMovieMotionHumanPosture = observed ??
      (t === 0 ? opened?.value : t === duration ? closed?.value : undefined) ??
      base.posture(
      t,
      projection,
      evaluation,
    );
    if (bowing !== undefined) posture = bowing.write(posture, t);

    // Head, shoulder and trunk angles, added to what the stand holds.
    const joints: IAutoMovieMotionHumanPosture["joints"] = {
      ...posture.joints,
    };
    if (add !== undefined) add(joints, u, envelope);

    const requests: IAutoMovieMotionHumanArmTarget.ISided[] = [];
    const point: IAutoMovieVector3 | undefined = geometry && moving.length > 0 ? target(t) : undefined;
    for (const one of moving) {
      if (!geometry) {
        one.hand.fingers(
          { shape: one.shape, curl: curl(u, mods.extent) },
          envelope,
          joints,
        );
        continue;
      }
      const hand: IGestureHandsHandRead = one.hand.hand(
        posture,
        one.stroke(u, input(posture, one.side, point)),
        envelope,
        joints,
      );
      requests.push(hand.request);
    }
    return { posture: { ...posture, joints }, requests, envelope };
  }
  // The arms planned over the whole gesture as one trajectory, when the
  // gesture is planned, so no posture read plans them.
  const motion: ReturnType<typeof gestureHandsPlanned> | undefined =
    sides.length === 0
      ? undefined
      : gestureHandsPlanned(
          body,
          { start: 0, ready: prepare, relax: retractAt, end: duration },
          moving,
          (
            t: number,
            projection?: IAutoMovieMotionHumanPosture.Projection,
          ): IGestureHandsPrior => {
            if (base.observe === undefined || t === 0 || t === duration)
              return prior(t, true, projection);
            // A rejected trial cannot publish its trajectory. Complete the
            // synchronous solver on the admitted opening posture only.
            if (errors.length > 0)
              return prior(t, true, projection, undefined, opened!.value);
            const lower: ReturnType<typeof base.observe> = base.observe(t);
            warnings.push(...(lower.warnings ?? []));
            if (!lower.success) errors.push(...lower.errors);
            return prior(t, true, projection, undefined, lower.value ?? opened!.value);
          },
          weight,
          humanArmPlannedTogether(context.handover, stretches, context.tempo),
        );

  if (errors.length !== 0)
    return withContactWarnings({ success: false, value: null, errors }, { warnings }, motion);
  if (motion?.success === false) return withContactWarnings(motion, { warnings });
  const arms: readonly IAutoMovieMotionHumanArmTrajectory.Played[] | undefined = motion?.value;
  const written: ReturnType<typeof gestureHandsPrepareWritten> | undefined =
    arms === undefined ? undefined : gestureHandsPrepareWritten(sides, arms);
  // The moving arms at the entry and at rest, as the carry reads them.
  const entered: Partial<
    Record<AutoMovieHumanSide, IAutoMovieMotionHumanArmAngles.IAngles>
  > = moving.reduce(
    (angles, one: IGestureHandsMovingArm) => ({
      ...angles,
      [one.side]: one.begin,
    }),
    {},
  );
  const rested: Partial<
    Record<AutoMovieHumanSide, IAutoMovieMotionHumanArmAngles.IAngles>
  > = moving.reduce(
    (angles, one: IGestureHandsMovingArm) => ({
      ...angles,
      [one.side]: one.rest,
    }),
    {},
  );

  const carry: ReturnType<typeof prepareHumanArmJointCarry> =
    prepareHumanArmJointCarry(body);
  const planned: IPreparedGesturePlan = {
    end: duration,
    phases,
    events,
    ...(variations.length === 0 ? {} : { variations }),
    ...humanPhysicsDeclared(context.params, window),
    contacts: base.contacts,

    // The hands the gesture moves, so a hand that holds a prop is refused it.
    ...(sides.length === 0 ? {} : { hands: sides }),
    ...(context.carrier === undefined
      ? {}
      : {
          enteredChannels: HUMAN_CHANNEL_ORDER.filter(
            (channel: AutoMovieMotionHumanChannel): boolean =>
              sides.some(
                (side: AutoMovieHumanSide): boolean =>
                  channel === `${side}Arm` || channel === `${side}Hand`,
              ),
          ),
        }),
    ...(context.carrier === undefined && !layered
      ? {}
      : {
          channels: HUMAN_CHANNEL_ORDER.filter(
            (c: AutoMovieMotionHumanChannel): boolean => claimed.includes(c),
          ),
        }),
    posture: (t, projection, evaluation) => {
      // The last instant of the gesture is read by clamping.
      const clamped: number = Math.min(duration, Math.max(0, t));
      if (clamped > 0 && clamped < duration)
        return interior(clamped, projection, evaluation);
      const { posture, requests, envelope }: IGestureHandsPrior = prior(
        clamped,
        true,
        projection,
        evaluation,
      );
      return arms === undefined
        ? posture
        : carry(
            goals(posture, requests),
            clamped < prepare ? entered : rested,
            envelope,
            undefined,
          );
    },
  };
  /**
   * Read fingers and the base at the actual second, then write the prepared
   * moving arms.
   */
  function interior(
    t: number,
    projection: IAutoMovieMotionHumanPosture.Projection | undefined,
    evaluation: IAutoMovieMotionHumanEvaluation | undefined,
  ): IAutoMovieMotionHumanPosture {
    const { posture }: IGestureHandsPrior = prior(
      t,
      false,
      projection,
      evaluation,
    );
    return written === undefined ? posture : written(posture, t);
  }

  return withContactWarnings({ success: true, value: planned }, { warnings }, motion);
}
