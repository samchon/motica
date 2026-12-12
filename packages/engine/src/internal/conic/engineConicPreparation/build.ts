import { readGeometryFailureReason } from "../../geometry-result/readGeometryFailureReason";
import type {
  IAutoMovieResult,
  IAutoMovieConicFieldJet,
  IAutoMovieConicHermite,
  IAutoMovieViewConic,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { curvature } from "../engineConicArcField/curvature";
import type { Own } from "./Own";
import { end } from "./end";

/**
 * Build one preparation's quarters.
 *
 * A `null` own keeps the independent generic end calculations.
 */
export function build<T>(
  ops: IAutoMovieConicFieldJet.IAlgebra<T>,
  extents: readonly T[],
  shoulders: readonly T[],
  curvatures: readonly T[],
  own: Own<T> | null,
): IAutoMovieViewConic.ICurve<T> {
  if (
    extents.length !== 4 ||
    shoulders.length !== 4 ||
    curvatures.length !== 4 ||
    !extents.every((v: T): boolean => ops.value(v) > 0) ||
    !shoulders.every(
      (v: T): boolean => ops.value(v) > 0 && ops.value(v) < 1,
    ) ||
    !curvatures.every((v: T): boolean => ops.value(v) > 0)
  )
    return {
      quarters: [],
      failure:
        "conic quarters need four positive extents/curvatures and shoulders inside (0,1)",
    };
  const quarters: IAutoMovieViewConic.IQuarter<T>[] = [];
  for (let q: number = 0; q < 4; q++) {
    const a: T = extents[q]!;
    const b: T = extents[(q + 1) % 4]!;
    const r: T = shoulders[q]!;
    const start: IAutoMovieResult<IAutoMovieConicHermite.IPatch<T> | null, IAutoMovieGeometryError, null> =
      end(
        ops,
        a,
        b,
        r,
        curvatures[q]!,
        own === null ? curvature(ops, a, b, r) : own.after[q]!,
      );
    const terminal: IAutoMovieResult<IAutoMovieConicHermite.IPatch<T> | null, IAutoMovieGeometryError, null> =
      end(
        ops,
        b,
        a,
        r,
        curvatures[(q + 1) % 4]!,
        own === null ? curvature(ops, b, a, r) : own.before[(q + 1) % 4]!,
      );
    if (!start.success)
      return {
        quarters: [],
        failure: `quarter ${q}: ${readGeometryFailureReason(start)}`,
      };
    if (!terminal.success)
      return {
        quarters: [],
        failure: `quarter ${q}: ${readGeometryFailureReason(terminal)}`,
      };

    // A positive local support can be smaller than one global-angle ulp.
    // It is still a valid rational piece: keep its native length and exact
    // guide jet. A rounded global query outside it reads the original conic.
    const guides: [T, T] = [
      ops.subtract(a, ops.multiply(ops.multiply(curvatures[q]!, a), a)),
      ops.subtract(
        b,
        ops.multiply(ops.multiply(curvatures[(q + 1) % 4]!, b), b),
      ),
    ];
    quarters.push({
      extents: [a, b],
      shoulder: r,
      start: start.value,
      end: terminal.value,
      guides,
      parameters: [],
      curvatures: [curvatures[q]!, curvatures[(q + 1) % 4]!],
    });
  }
  return { quarters, failure: null };
}
