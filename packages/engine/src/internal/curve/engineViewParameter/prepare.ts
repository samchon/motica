import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import type {
  IAutoMovieConstructionOutlineParameter,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

/**
 * Copy a root or angle map with finite endpoints in millimetres.
 *
 * An angle map needs a positive representable span. `undefined` keeps the
 * station identity; an invalid map returns its diagnostic.
 */
export function prepare(
  parameter: IAutoMovieConstructionOutlineParameter | undefined,
): IAutoMovieResult<IAutoMovieConstructionOutlineParameter | undefined, IAutoMovieGeometryError, null> {
  if (parameter === undefined) return { success: true, value: undefined };
  if (parameter.type === "root")
    return { success: true, value: { ...parameter } };
  // Finite endpoints can still overflow their span.
  return parameter.top > parameter.bottom &&
    parameter.top - parameter.bottom < Infinity
    ? { success: true, value: { ...parameter } }
    : refuseGeometry(
        "measurement",
        "angle parameter needs increasing endpoints and a representable span",
        {
          path: "$input.parameter",
          value: parameter,
          expected: "An angle interval with top above bottom and a representable span.",
          fix: "Use two increasing station endpoints whose difference is representable.",
        },
      );
}
