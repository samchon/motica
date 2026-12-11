import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanHand } from "../../authoring/AutoMovieMotionHumanHand";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { retimeHumanPart } from "../prepared-motion-travel/retimeHumanPart";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * Type text on a keyboard prop with the index fingertips.
 */
export function handType<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanHand.IType<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const start: number = props.phases.time(props.start);
  const prepared: ReturnType<typeof AutoMovieMotionHumanHand.prepareTyping> = AutoMovieMotionHumanHand.prepareTyping(
    { ...context, offset: context.offset + start },
    { ...props, placement: props.placement ?? "overlay" },
  );
  if (!prepared.success) return prepared;
  const { end, part }: IAutoMovieMotionHumanHand.IPreparedTyping = prepared.value;
  const admitted: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("typing.end", start + end, {
    kind: "range", minimum: start, maximum: props.phases.end, unit: "s",
  });
  if (!admitted.success)
    return { ...prepared, ...humanValidationFailure(context, admitted.errors, start + end) };
  const moved: ReturnType<typeof retimeHumanPart> = retimeHumanPart(part, {
    offset: start,
    scale: 1,
    sourceEnd: end,
    targetEnd: props.phases.end,
  });
  return withContactWarnings(moved, prepared, admitted);
}
