import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanVariation,
  IAutoMovieResult,
} from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";


/**
 * Draw a bounded quantity evenly between its bounds, once per instance and
 * keyed like a choice's draw.
 * Parameter context: The occurrence's context, whose draws apply.
 * Parameter props: The key, the bounds and their source.
 * Returns: The value and its report entry, or a `parameter` finding for a maximum below the minimum.
 */
export function drawHumanVariationBetween(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanVariation.IBetween,
): IAutoMovieResult<IAutoMovieMotionHumanVariation.IQuantified, IAutoMovieMotionError, null> {
  if (!(props.maximum >= props.minimum))
    return refuseHumanMotion({
      kind: "parameter",
      performer: context.subject,
      axis: "maximum",
      value: props.maximum,
      feasible: null,
      reason: "a quantity drawn between two bounds needs the greater bound at or above the lesser",
      fix: "give a maximum at or above the minimum",
    }, context.offset);
  const value: number =
    props.minimum +
    (props.maximum - props.minimum) *
      context.random(`variation/${props.key}/between`).float(0);
  return { success: true, value: { value, use: { key: props.key, value, source: props.source } } };
}
