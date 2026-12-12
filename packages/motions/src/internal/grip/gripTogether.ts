import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGrip,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanGrip } from "../../authoring/AutoMovieMotionHumanGrip";
import { AutoMovieMotionHumanSlot } from "../../authoring/AutoMovieMotionHumanSlot";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import { propOf } from "./propOf";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * Closes both hands on distinct points of one prop handle, then releases them
 * together. Use it to brace a long handle with two hands while another
 * performer or the scene carries the prop. For two distinct sites, use one
 * {@link on} per site; for a prop carried by one hand, use `Custody.move` with
 * its optional `support`.
 */
export function gripTogether<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanGrip.ITogether<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const subject: ReturnType<typeof propOf> = propOf(props.target, context.offset);
  if (!subject.success) return subject;
  const entity: string = subject.value;
  const site: string = props.target.site;
  const bound: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, entity);
  if (!bound.success) return bound;
  const length: number | undefined = bound.value.prop.affordances?.find(
      (a: IAutoMovieAffordance): boolean => a.id === site,
    )?.length;
  if (length === undefined || length <= 0)
    return humanValidationFailure(context, [{
      kind: "affordance",
      axis: "target",
      value: site,
      reason: "two hands need a handle with a positive declared length",
      fix: "name the long handle both hands can share",
    }]);
  if (
    Math.abs(props.right - props.left) * length <
    context.body.measure.handBreadth
  )
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "right",
      value: props.right,
      reason: "both hands need one hand breadth between their grip centres",
      fix: "move the hands farther apart or use a longer handle",
    }]);
  const left: ReturnType<typeof AutoMovieMotionHumanGrip.on> = AutoMovieMotionHumanGrip.on(
    context,
    {
      ...props,
      side: "left",
      along: props.left,
      take: false,
      recourse: [],
    },
  );
  const right: ReturnType<typeof AutoMovieMotionHumanGrip.on> = AutoMovieMotionHumanGrip.on(
    context,
    {
      ...props,
      side: "right",
      along: props.right,
      take: false,
      recourse: [],
    },
  );
  const warnings: readonly IAutoMovieMotionError[] = [
    ...(left.warnings ?? []),
    ...(right.warnings ?? []),
  ];
  const findings: { warnings?: typeof warnings } = warnings.length === 0 ? {} : { warnings };
  if (!left.success || !right.success)
    return {
      success: false,
      value: null,
      errors: [...(left.success ? [] : left.errors), ...(right.success ? [] : right.errors)],
      ...findings,
    };
  // Both hands close and open together, so one hand's events name both, and
  // the performer as a whole holds the handle's slot over the grip.
  const value: IAutoMovieMotionHumanPreparedPart = {
    ...joinHumanParts([left.value, right.value]),
    events: left.value.events,
    claims: AutoMovieMotionHumanSlot.claim(context, {
      phases: props.phases,
      entity,
      site,
      role: "grip",
      start: props.time,
      end: props.release,
    }).claims,
  };
  return { success: true, value, ...findings };
}
