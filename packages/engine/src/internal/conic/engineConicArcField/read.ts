import type {
  IAutoMovieConicArc,
  IAutoMovieConicArcField,
  IAutoMovieConicFieldJet,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import { AD } from "../engineConicFieldJet/AD";
import { evaluate } from "./evaluate";
import { finish } from "./finish";
import { orient } from "./orient";
import { weight } from "./weight";

/** Read quadratic source partials at an already selected numeric clock. */
export function read(
  extents: readonly [
    IAutoMovieConicFieldJet.IJet,
    IAutoMovieConicFieldJet.IJet,
  ],
  shoulder: IAutoMovieConicFieldJet.IJet,
  ray: IAutoMovieConicArc.IRay,
): IAutoMovieConicArcField.IRead {
  const native: number | null = ray.native;
  const invalidFirst: boolean = extents[0][0] <= 0;
  const invalidSecond: boolean = extents[1][0] <= 0;
  const invalidShoulder: boolean = shoulder[0] <= 0 || shoulder[0] >= 1;
  if (native === null || invalidFirst || invalidSecond || invalidShoulder) {
    const errors: IAutoMovieGeometryError[] = [];
    function invalid(path: string, value: unknown, reason: string): void {
      errors.push(...refuseGeometry("measurement", reason, { path, value }).errors);
    }
    if (native === null)
      invalid("$input.ray.native", native, "The conic ray needs a selected native clock.");
    if (invalidFirst)
      invalid("$input.extents[0]", extents[0], "The first conic extent must be positive.");
    if (invalidSecond)
      invalid("$input.extents[1]", extents[1], "The second conic extent must be positive.");
    if (invalidShoulder)
      invalid("$input.shoulder", shoulder, "The conic shoulder must lie inside (0,1).");
    return { success: false, value: null, errors };
  }

  const a: IAutoMovieConicFieldJet.IJet = extents[ray.reverse ? 1 : 0];
  const b: IAutoMovieConicFieldJet.IJet = extents[ray.reverse ? 0 : 1];
  const geometry: IAutoMovieConicArcField.IGeometry<IAutoMovieConicFieldJet.IJet> =
    evaluate(AD, a, b, weight(AD, shoulder), AD.constant(native));
  return finish(orient(AD, geometry, ray.reverse), ray);
}
