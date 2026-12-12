import { AutoMovieEnginePhysics } from "@automovie/engine";
import type { IAutoMoviePhysicalShape } from "@automovie/interface";

import { ORIGIN } from "../reference-frames/ORIGIN";

/**
 * A shape's segment distance in its own frame, its preparation's refusal
 * deferred: a shape refuses only at the probe that reaches it, after the
 * sphere gate.
 *
 * @param shape The shape.
 * @returns The shape's distance reader, or one that raises the shape's
 *   refusal when read.
 */
export function prepareHumanAuditShapeDistance(
  shape: IAutoMoviePhysicalShape,
): AutoMovieEnginePhysics.SegmentDistance {
  try {
    return AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(shape)(
      ORIGIN,
    );
  } catch (error) {
    return (): never => {
      throw error;
    };
  }
}
