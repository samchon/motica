import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanTouchForm,
  IAutoMovieMotionHumanVariation,
} from "@automovie/interface";

import { AutoMovieMotionHumanVariation } from "../../../authoring/AutoMovieMotionHumanVariation";

/**
 * This performer's own value of one of a touch kind's measures: the stroke's
 * lift or travel in metres, or the default hold in seconds.
 *
 * The kind's value is the nominal at every skill, since a social or
 * self-directed touch is not trained; what skill changes is how regularly a
 * performer repeats it. A novice's touch strays a quarter of the nominal and
 * an elite's a tenth, half of it the performer's own habit, so one person
 * pats harder or holds longer than another in every take (provisional).
 *
 * @param context The occurrence, whose seed, style and skill draw.
 * @param kind The touch kind, which keys the draw.
 * @param measure The measure drawn.
 * @param nominal The kind's value, nonnegative.
 * @returns The drawn value and its report entry.
 */
export function drawn(
  context: IAutoMovieMotionHumanActionContext,
  kind: IAutoMovieMotionHumanTouchForm.Kind,
  measure: "lift" | "travel" | "hold",
  nominal: number,
): IAutoMovieMotionHumanVariation.IQuantified {
  return AutoMovieMotionHumanVariation.quantity(context, {
    range: {
      key: `touch.${kind}.${measure}`,
      novice: nominal,
      elite: nominal,
      unit: measure === "hold" ? "s" : "m",
      axis: measure === "hold" ? "timing" : "path",
      scatter: SCATTER,
      source: SOURCE,
    },
  });
}

const SCATTER: readonly [number, number] = [0.25, 0.1];

const SOURCE: IAutoMovieMotionHumanDefault.ISource = {
  type: "provisional",
  missing:
    "the between- and within-person spread of a touch's stroke amplitude and dwell for each touch kind (Jung et al. 2017 report durations and pressures per gesture class, not their spread per person)",
};
