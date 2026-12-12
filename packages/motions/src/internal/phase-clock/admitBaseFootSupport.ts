import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * Admit a foot's support only when it keeps a world-space plant while the
 * transition remaps time: the ground, or a prop that rests through the
 * transition's end.
 *
 * A prop rests when its reader says so, or else when it is neither moved,
 * pointed, posed, mounted, worn nor held.
 *
 * @param context The action's context.
 * @param end The transition's end, action seconds.
 * @param support The foot's support.
 * @returns An admission or the `affordance` finding on a support that moves.
 */
export function admitBaseFootSupport(
  context: IAutoMovieMotionHumanActionContext,
  end: number,
  support: IAutoMovieMotionHumanContactWindow.ISupport,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  if (support.kind === "ground") return { success: true, value: undefined };
  if (support.kind === "prop") {
    const bound: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, support.subject);
    if (!bound.success) return bound;
    const reader: IAutoMovieMotionHumanPropReader = bound.value;
    const { motion, point, poseAt, mounted, worn, held } = reader.prop;
    const fixed: boolean =
      reader.restsThrough?.(context.offset + end) ??
      (motion === undefined &&
        point === undefined &&
        poseAt === undefined &&
        mounted === undefined &&
        worn === undefined &&
        held === undefined);
    if (fixed) return { success: true, value: undefined };
  }
  return humanValidationFailure(context, [{
    kind: "affordance",
    axis: "support",
    value: support.subject,
    reason: "the transition maps a prepared stance onto the authored clock",
    fix: "use a stationary support for both feet",
  }]);
}
