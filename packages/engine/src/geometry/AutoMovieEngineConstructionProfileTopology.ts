import type {
  IAutoMovieConstructionProfile,
  IAutoMovieConstructionProfileLoop,
  IAutoMovieConstructionProfilePiece,
  IAutoMovieConstructionProfileSource,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { admitConstructionProfileTopology } from "../internal/construction-profile/admitConstructionProfileTopology";
import { periodConstructionProfileTopology } from "../internal/construction-profile/periodConstructionProfileTopology";

/**
 * Admit explicit original end roles and exact periodic source-chart capability.
 *
 * A pole names an actual point collapse of the entire original contour; it
 * never caps an ordinary open end. The source keeps its original Point0 and
 * unavailable physical2 there. A periodic surface is available only when one
 * actual piece covers one whole period of its same original function.
 */
export namespace AutoMovieEngineConstructionProfileTopology {
  /**
   * Admit the explicit end-role tag and any declared source clock period.
   * Supported end roles are bottom, top and both. An original curve period must
   * be finite and positive in that curve's own clock units.
   *
   * @param definition Profile carrying the end roles and piece source keys.
   * @param source Original curve owners looked up by those keys.
   */
  export function admit(
    definition: IAutoMovieConstructionProfile,
    source: IAutoMovieConstructionProfileSource,
  ): IAutoMovieResult<null, IAutoMovieGeometryError> {
    return admitConstructionProfileTopology(definition, source);
  }

  /**
   * Normalize one complete original period without fitting or joining different
   * functions.
   */
  export function period(
    loop: IAutoMovieConstructionProfileLoop,
    piece: IAutoMovieConstructionProfilePiece,
    curve: IAutoMovieConstructionProfileSource.ICurve,
  ): number | undefined {
    return periodConstructionProfileTopology(loop, piece, curve);
  }
}
