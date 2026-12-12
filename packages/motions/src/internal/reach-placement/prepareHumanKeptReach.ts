import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMotionSampling,
} from "@automovie/engine";
import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanArmPlanned,
  IAutoMovieMotionHumanArmTrajectory,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPosture,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanArmPlayedWritten } from "../arm-contact-playback/prepareHumanArmPlayedWritten";
import { prepareHumanArmAnglesAngles } from "../arm-placement/prepareHumanArmAnglesAngles";
import { humanArmPlannedPlanned } from "../arm-pose-planning/humanArmPlannedPlanned";
import { humanClearanceSubjectsPerformerOf } from "../pose-clearance/humanClearanceSubjectsPerformerOf";
import { prepareHumanClearanceSubjectsEntityMissing } from "../pose-clearance/prepareHumanClearanceSubjectsEntityMissing";
import { prepareHumanClearanceSubjectsKeeper } from "../pose-clearance/prepareHumanClearanceSubjectsKeeper";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import type { IPartnerOverlap } from "./prepare-human-kept-reach-admission/IPartnerOverlap";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { observeStrokeGoal } from "../repeat-placement/observeStrokeGoal";
import type { IKeptReach } from "./prepare-human-kept-reach/IKeptReach";
import { prepareHumanKeptReachAdmission } from "./prepareHumanKeptReachAdmission";
import { prepareHumanReachPartnerClearance } from "./prepareHumanReachPartnerClearance";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Plan clearance over the swept arm, then play the joints that were checked. */
export function prepareHumanKeptReach(
  context: IAutoMovieMotionHumanActionContext,
  props: IKeptReach,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPosture, IAutoMovieMotionError, null> {
  const { side, span }: IKeptReach = props;
  const lower: ReturnType<typeof prepareHumanBeneathObservation> = prepareHumanBeneathObservation(
    context,
    props.end,
  );
  const keep: ReturnType<typeof prepareHumanClearanceSubjectsKeeper> =
    prepareHumanClearanceSubjectsKeeper(context, props.keep);
  const { onPartner }: IKeptReach["keep"] = props.keep;
  const performer: IAutoMovieMotionHumanPerformerReader | undefined =
    onPartner === undefined ? undefined : humanClearanceSubjectsPerformerOf(context, onPartner.subject);
  if (onPartner !== undefined && (performer === undefined || performer.body.colliders.segments.length === 0))
    return prepareHumanClearanceSubjectsEntityMissing(onPartner.subject, context.subject, context.offset + span.start);
  const partner: ReturnType<typeof prepareHumanReachPartnerClearance> | undefined =
    performer === undefined
      ? undefined
      : prepareHumanReachPartnerClearance(context, performer, onPartner!.region);
  const { share }: ReturnType<typeof AutoMovieEngineMotionSampling.prepareMinimumJerk> =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const rise: (ratio: number) => number = props.rise ?? share;
  type Observation = ReturnType<typeof lower>;
  type Goal = ReturnType<typeof observeStrokeGoal>;
  function checked(posture: IAutoMovieMotionHumanPosture, t: number): Goal {
    const measured: Goal = observeStrokeGoal(props.goal, posture, t);
    if (!measured.success) return measured;
    const goal: IAutoMovieHumanLimbGoal = measured.value;
    if (partner === undefined) return withContactWarnings(keep(goal, t), measured);
    const { clear, rests }: ReturnType<typeof partner> = partner(t);
    return withContactWarnings(keep({
      ...goal,
      clear: goal.clear === undefined ? clear : [...goal.clear, ...clear],
      rests: goal.rests === undefined ? rests : [...goal.rests, ...rests],
    }, t), measured);
  }
  // The synchronous solver starts with the goal family at ready. Keep that
  // observation for its first read and abandon the whole candidate on loss
  // of any later input. No callback may publish a failed trial.
  const opening: Observation = lower(span.ready);
  if (!opening.success) return opening;
  const target: Goal = withContactWarnings(checked(opening.value, span.ready), opening);
  if (!target.success) return target;
  const warnings: IAutoMovieMotionError[] = [...(target.warnings ?? [])];
  let refusal: IAutoMovieResult.IFailure<null, IAutoMovieMotionError> | undefined;
  const before: (t: number) => IAutoMovieMotionHumanPosture =
    (t: number): IAutoMovieMotionHumanPosture => {
      if (t === span.ready || refusal !== undefined) return opening.value;
      const measured: Observation = lower(t);
      if (measured.warnings !== undefined) warnings.push(...measured.warnings);
      if (measured.success) return measured.value;
      refusal = measured;
      return opening.value;
    };
  const arm: IAutoMovieMotionHumanArmPlanned.IPlanned = {
    side,
    rest: prepareHumanArmAnglesAngles(side)(context.entry.pose),
    goal: (posture: IAutoMovieMotionHumanPosture, t: number): IAutoMovieHumanLimbGoal => {
      if (t === span.ready || refusal !== undefined) return target.value;
      const measured: Goal = checked(posture, t);
      if (measured.warnings !== undefined) warnings.push(...measured.warnings);
      if (measured.success) return measured.value;
      refusal = measured;
      return target.value;
    },
    weight: (t: number): number => {
      if (t < span.ready) return rise((t - span.start) / (span.ready - span.start));
      if (t <= span.relax) return 1;
      return 1 - share((t - span.relax) / (span.end - span.relax));
    },
    ...(props.on === undefined ? {} : { on: props.on }),
  };
  function plan(
    span: IAutoMovieMotionHumanArmPlanned.ISpan,
  ): ReturnType<typeof humanArmPlannedPlanned> {
    const result: ReturnType<typeof humanArmPlannedPlanned> =
      humanArmPlannedPlanned(context.body, span, [arm], before);
    if (refusal === undefined && result.warnings !== undefined) warnings.push(...result.warnings);
    const outcome: typeof result = refusal ?? result;
    return warnings.length === 0 ? outcome : { ...outcome, warnings };
  }
  const write: ReturnType<typeof prepareHumanArmPlayedWritten> =
    prepareHumanArmPlayedWritten(side);
  let refined: typeof span = span;
  let planned: ReturnType<typeof plan> = plan(refined);
  if (!planned.success) return planned;
  let played: IAutoMovieMotionHumanArmTrajectory.Played = planned.value[0]!;
  if (performer !== undefined) {
    const admit: ReturnType<typeof prepareHumanKeptReachAdmission> = prepareHumanKeptReachAdmission(
      context,
      side,
      performer,
    );
    for (let attempt = 0; ; ++attempt) {
      const admitted: ReturnType<typeof admit> = admit(refined, (t: number): Observation => {
        const measured: Observation = lower(t);
        if (!measured.success) return measured;
        const arm: IAutoMovieMotionHumanArmTrajectory.IPlayed = played(t);
        return { ...measured, value: write(measured.value, arm, arm.digits) };
      });
      if (!admitted.success) return withContactWarnings(admitted, { warnings });
      if (admitted.warnings !== undefined) warnings.push(...admitted.warnings);
      const overlap: readonly IPartnerOverlap[] = admitted.value;
      if (overlap.length === 0) break;
      const worst: IPartnerOverlap = overlap.reduce(
        (a: IPartnerOverlap, b: IPartnerOverlap): IPartnerOverlap => a.depth >= b.depth ? a : b,
      );
      if (attempt === 2) {
        const failed: ReturnType<typeof refuseHumanMotion> = refuseHumanMotion({
          kind: "reach",
          axis: "region",
          value: worst.depth,
          feasible: {
            kind: "range",
            minimum: 0,
            maximum: AutoMovieEngineFilmTolerance.SELF,
            unit: "m",
          },
          reason: `the displayed arm overlaps the partner by ${(worst.depth * 1000).toFixed(1)} mm at ${worst.time.toFixed(3)} s`,
          fix: "stage the body nearer the touched side or allow more room for the arm",
        }, context.offset + worst.time);
        return warnings.length === 0 ? failed : { ...failed, warnings };
      }
      refined = {
        ...refined,
        knots: [...new Set([...(refined.knots ?? []), ...overlap.map(({ time }: IPartnerOverlap): number => time)])],
      };
      planned = plan(refined);
      if (!planned.success) return planned;
      played = planned.value[0]!;
    }
  }
  return {
    success: true,
    ...(warnings.length === 0 ? {} : { warnings }),
    value: {
      type: "posture",
      name: `reach.keep.${side}.${span.start}.${span.end}`,
      slot: 0,
      start: span.start,
      end: span.end,
      over: true,
      channels: [`${side}Arm`, `${side}Hand`],
      driven: [`${side}Arm`],
      read(t: number): IAutoMovieMotionHumanPosture {
        const arm: IAutoMovieMotionHumanArmTrajectory.IPlayed = played(t);
        return write(context.entry.posture, arm, arm.digits);
      },
    },
  };
}
