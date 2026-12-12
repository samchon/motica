import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanVariation,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { HUMAN_VARIATION_DRAW_TRUNCATE } from "./HUMAN_VARIATION_DRAW_TRUNCATE";
import { prepareHumanVariationDrawNormals } from "./prepareHumanVariationDrawNormals";
import { nonnegativeHumanVariationFinding } from "./nonnegativeHumanVariationFinding";

/** Draw a deterministic displacement within the admitted extent. */
export function varyHumanOffset(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanVariation.IOffset,
): IAutoMovieResult<IAutoMovieMotionHumanVariation.IOffsetted, IAutoMovieMotionError, null> {
  const finding: IHumanMotionAbortProps | null =
    nonnegativeHumanVariationFinding("deviation", props.deviation, "") ??
    nonnegativeHumanVariationFinding("bound", props.bound, "");
  if (finding !== null)
    return refuseHumanMotion({ ...finding, performer: context.subject }, context.offset);
  const reach: number =
    HUMAN_VARIATION_DRAW_TRUNCATE * Math.sqrt(props.dimensions);
  const sigma: number =
    props.deviation * Math.min(1, props.bound / (reach * props.deviation || 1));
  const normals: number[] =
    sigma === 0
      ? Array.from({ length: props.dimensions }, (): number => 0)
      : prepareHumanVariationDrawNormals(props.dimensions)({
          random: context.random(`variation/${props.key}/offset`),
          index: 0,
        });
  const offset: number[] = normals.map((z: number): number => sigma * z);
  const value: IAutoMovieMotionHumanVariation.IOffsetted = {
    offset,
    use: {
      key: props.key,
      value: Math.hypot(...offset),
      source: {
        type: "derived",
        formula:
          "a standard normal per component truncated at TRUNCATE spreads, times the caller's deviation shrunk to fit its bound",
        from: [],
      },
    },
  };
  return { success: true, value };
}
