import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanEffector,
  IAutoMovieMotionHumanLimits,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanReach,
  IAutoMovieMotionHumanVariation,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanLimits } from "../../authoring/AutoMovieMotionHumanLimits";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareHumanReachLegShift } from "../reach-placement/prepareHumanReachLegShift";
import { prepareHumanReachTrajectoryLeg } from "../reach-placement/prepareHumanReachTrajectoryLeg";
import type { ITrajectory } from "./ITrajectory";
import { keyedLimb } from "./keyedLimb";
import { stages } from "./stages";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A leg moved through its stages (a kick, a step onto a rung, a knee to a
 * pad), planned as `arm` is, the knee bent as `knee` asks and a knee or shin
 * goal's shank laid at `fold`. Refuses with `parameter` (axis `fold`) for a
 * fold outside the knee's flexion range or with no knee or shin stage.
 */
export function reachLeg<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanReach.ILeg<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const left: boolean = props.side === "left";
  const foot: string = left ? "leftFoot" : "rightFoot";
  if (
    context.entry.supports.length !== 0 &&
    context.entry.supports.every(
      (support: { part: string }): boolean => support.part === foot,
    )
  )
    return refuseHumanMotion({
      performer: context.subject,
      kind: "base",
      axis: "side",
      value: props.side,
      reason: `the ${props.side} leg bears the body's only support, so it cannot leave it to reach`,
      fix: "shift the weight onto another support first, or reach with the other leg",
    }, context.offset);
  if (props.fold !== undefined) {
    const range: IAutoMovieMotionHumanLimits.IRange | undefined =
      AutoMovieMotionHumanLimits.of(context).joints[
        left ? "leftLowerLeg" : "rightLowerLeg"
      ]?.flexion;
    const minimum: number = range?.minimum ?? 0;
    const maximum: number = range?.maximum ?? 0;
    if (!(props.fold >= minimum && props.fold <= maximum))
      return refuseHumanMotion({
        performer: context.subject,
        kind: "parameter",
        axis: "fold",
        value: props.fold,
        feasible: { kind: "range", minimum, maximum, unit: "degrees" },
        reason: `the knee flexes from ${minimum} to ${maximum} degrees, not ${props.fold}`,
        fix: "state a fold within the knee's flexion range",
      }, context.offset);
    const folds: boolean = props.stages.some(
      (stage: IAutoMovieMotionHumanReach.IStage<Instant>): boolean => {
        const effector: IAutoMovieMotionHumanEffector | undefined =
          stage.type === "goal" ? stage.goal.effector : stage.effector;
        return effector?.type === "knee" || effector?.type === "shin";
      },
    );
    if (!folds)
      return refuseHumanMotion({
        performer: context.subject,
        kind: "parameter",
        axis: "fold",
        value: props.fold,
        reason: "the fold lays the shank from a knee or a shin goal, and no stage moves either",
        fix: "drop the fold, or reach the knee or the shin to a goal",
      }, context.offset);
  }
  const uses: IAutoMovieMotionHumanDefault.IUse[] = [];
  const variations: IAutoMovieMotionHumanVariation.IUse[] = [];
  const planned: ReturnType<typeof stages> = stages(
    context,
    props,
    props.side,
    "leg",
    "relaxed",
    (left ? context.entry.feet.left : context.entry.feet.right).ankle,
    uses,
    variations,
    (goal) =>
      prepareHumanReachTrajectoryLeg(context, {
        ...goal,
        ...(props.knee === undefined ? {} : { bend: props.knee }),
        ...(props.fold === undefined ? {} : { fold: props.fold }),
      }),
  );
  if (!planned.success) return planned;
  const trajectory: ITrajectory = planned.value;
  const shifted: ReturnType<typeof prepareHumanReachLegShift> | undefined =
    props.shift === true
      ? prepareHumanReachLegShift(
          context,
          props.side,
          trajectory,
          props.phases.end,
        )
      : undefined;
  const warnings: IAutoMovieMotionError[] = [...(planned.warnings ?? []), ...(shifted?.warnings ?? [])];
  if (shifted !== undefined && !shifted.success)
    return { ...shifted, ...(warnings.length === 0 ? {} : { warnings }) };
  const shift: IAutoMovieMotionHumanPreparedPart | undefined = shifted?.value;
  const based: IAutoMovieMotionHumanActionContext = shift === undefined
    ? context
    : { ...context, beneath: [...(context.beneath ?? []), shift] };
  const keyed: ReturnType<typeof keyedLimb> = keyedLimb(based, {
    limb: left ? "leftLeg" : "rightLeg",
    side: props.side,
    trajectory,
    end: props.phases.end,
    command: "AutoMovieMotionHumanReach.leg",
  });
  warnings.push(...(keyed.warnings ?? []));
  const notes: Pick<typeof keyed, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (!keyed.success) return { ...keyed, ...notes };
  return { success: true, ...notes, value: prepareHumanPart({
    tracks: [
      ...(shift?.tracks ?? []),
      keyed.value.track,
    ],
    events: trajectory.events ?? [],
    contacts: shift === undefined
      ? (trajectory.contacts ?? [])
      : [...shift.contacts, ...(trajectory.contacts ?? [])],
    defaults: uses,
    variations,
  }) };
}
