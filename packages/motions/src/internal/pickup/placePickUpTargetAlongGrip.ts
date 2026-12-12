import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanGrasp,
  IAutoMovieMotionHumanPickUp,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IPickUpAlongContext } from "./IPickUpAlongContext";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/**
 * A pick up's grasp target moved to the place along its grip's band the
 * parameters name (`IAutoMovieMotionHumanPickUp.Along`): the grip point slid
 * along the band's wrapped axis by the share's distance from the middle, the
 * band's own length, with the approach and the width kept.
 * Parameter context: The pick up's context.
 * Parameter target: The grasp target at the band's middle, as the prop declares it.
 * Returns: The target at the named place; the given one when no place is named
 * or the band has no length.
 * A `parameter` refusal on `along` outside [0, 1].
 */
export function placePickUpTargetAlongGrip<
  Target extends Pick<IAutoMovieMotionHumanGrasp.ITarget, "point" | "axis">,
>(context: IPickUpAlongContext, target: Target): IAutoMovieResult<Target, IAutoMovieMotionError, null> {
  const along: IAutoMovieMotionHumanPickUp.Along | undefined =
    context.params.along;
  if (along === undefined) return { success: true, value: target };
  const shift: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("along", along, {
    kind: "range", minimum: 0, maximum: 1, unit: "",
  });
  if (!shift.success) return shift;
  const length: number =
    context
      .prop(context.params.prop)
      .prop.affordances?.find(
        (a: IAutoMovieAffordance): boolean => a.id === context.params.handle,
      )?.length ?? 0;
  const value: Target = {
    ...target,
    point: AutoMovieEngineVector3.add(
      target.point,
      AutoMovieEngineVector3.scale(target.axis, (shift.value - 0.5) * length),
    ),
  };
  return { ...shift, value };
}
