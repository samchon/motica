import type {
  AutoMovieHumanoidBone,
  IAutoMovieBone,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLimits,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { humanRangeConstraintAxes } from "./humanRangeConstraintAxes";
import { humanRangeConstraintOf } from "./humanRangeConstraintOf";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** Admit a timed narrowing within the registered joint ranges. */
export function prepareHumanLimitsNarrowing<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanLimits.INarrow<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const errors: IAutoMovieMotionError[] = [];
  const start: number = props.phases.time(props.start);
  const end: number = props.phases.time(props.end);
  if (end < start)
    errors.push(toHumanMotionError({
      performer: context.subject,
      kind: "parameter",
      axis: "to",
      value: props.end,
      feasible: { kind: "range", minimum: start, maximum: null, unit: "s" },
      reason: `the narrowing closes at ${end.toFixed(3)} s, before it opens at ${start.toFixed(3)} s`,
      fix: "name a closing instant at or after the opening one",
    }, context.offset + start));
  for (const [bone, joint] of Object.entries(props.joints) as [
    AutoMovieHumanoidBone,
    IAutoMovieMotionHumanLimits.IJoint,
  ][]) {
    // The bone's record, the first of the rig that has a constraint.
    const record: IAutoMovieBone | undefined =
      context.body.skeleton.bones.find(
        (candidate: IAutoMovieBone): boolean =>
          candidate.bone === bone && humanRangeConstraintOf(candidate) !== null,
      );
    const own: IAutoMovieMotionHumanLimits.IJoint | undefined =
      record === undefined
        ? undefined
        : humanRangeConstraintAxes(humanRangeConstraintOf(record)!);
    const axes: readonly {
      axis: keyof IAutoMovieMotionHumanLimits.IJoint;
      asked: IAutoMovieMotionHumanLimits.IRange;
      body: IAutoMovieMotionHumanLimits.IRange | undefined;
    }[] = [
      { axis: "flexion", asked: joint.flexion, body: own?.flexion },
      { axis: "abduction", asked: joint.abduction, body: own?.abduction },
      { axis: "twist", asked: joint.twist, body: own?.twist },
    ];
    for (const { axis, asked, body } of axes) {
      const empty: boolean = asked.minimum > asked.maximum;
      if (
        empty ||
        (body !== undefined &&
          (asked.minimum < body.minimum || asked.maximum > body.maximum))
      )
        errors.push(toHumanMotionError({
          performer: context.subject,
          kind: "parameter",
          axis: `joints.${bone}.${axis}`,
          value: asked,
          feasible: {
            kind: "range",
            minimum: body?.minimum ?? null,
            maximum: body?.maximum ?? null,
            unit: "degrees",
          },
          reason: empty
            ? `${bone}'s ${axis} is narrowed to no range, ${asked.minimum} to ${asked.maximum} degrees`
            : `${bone}'s ${axis} range ${asked.minimum} to ${asked.maximum} degrees widens the body's own ${body!.minimum} to ${body!.maximum}`,
          fix: "narrow the axis to a range inside the body's own, its least angle first",
        }, context.offset + start));
    }
  }
  if (errors.length !== 0) return { success: false, value: null, errors };
  return { success: true, value: prepareHumanPart({
    limits: [{ joints: props.joints, start: start, end: end }],
  }) };
}
