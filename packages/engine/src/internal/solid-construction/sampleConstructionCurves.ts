import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieConstructionCurve,
  IAutoMovieConstructionRealization,
  IAutoMovieSampleConstructionCurves,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { sampleConstructionCurvesSampleChain } from "./sampleConstructionCurvesSampleChain";

export function sampleConstructionCurves(
  realization: Pick<
    IAutoMovieConstructionRealization.IRealization,
    "chains" | "surfaces" | "diagnostics"
  >,
  options?: IAutoMovieSampleConstructionCurves.IOptions,
): IAutoMovieResult<IAutoMovieConstructionCurve[], IAutoMovieGeometryError> {
  /*
   * Samples per ring.
   */
  const phases: number = options?.phases ?? 48;

  /*
   * Subdivisions of each station interval along a guide and the axis.
   */
  const steps: number = options?.steps ?? 8;
  const curves: IAutoMovieConstructionCurve[] = [];
  function refuse(reason: string): IAutoMovieResult.IFailure<IAutoMovieConstructionCurve[], IAutoMovieGeometryError> {
    return { ...refuseGeometry("construction", reason), value: curves };
  }

  // Four must divide the phase count so that every quarter phase is one of the ring's own samples.
  if (phases < 8 || phases % 4 !== 0)
    return refuse(
      `sampleAutoMovieConstructionCurves: phases ${phases} is not at least 8 and divisible by four`,
    );
  if (steps < 1)
    return refuse(
      `sampleAutoMovieConstructionCurves: steps ${steps} is not positive`,
    );

  /*
   * Names of the nodes a diagnostic was reported on.
   */
  const blamed: Set<string> = new Set();
  for (const diagnostic of realization.diagnostics) blamed.add(diagnostic.node);

  /*
   * Surface by name; the first of a name wins, which is the chain's own, listed
   * before any blend's.
   */
  const surfaces: Map<string, IAutoMovieSolidSurface> = new Map();
  for (const surface of realization.surfaces)
    if (!surfaces.has(surface.name)) surfaces.set(surface.name, surface);

  /*
   * Every chain's curves, in the realization's chain order.
   */
  for (const chain of realization.chains) {
    /*
     * The chain's lofted surface.
     */
    const surface: IAutoMovieSolidSurface | undefined = surfaces.get(
      chain.name,
    );
    if (surface === undefined)
      return refuse(
        `sampleAutoMovieConstructionCurves: chain "${chain.name}" has no surface of its name`,
      );
    const sampled = sampleConstructionCurvesSampleChain(
      chain,
      surface,
      phases,
      steps,
      blamed.has(chain.name),
    );
    curves.push(...sampled.value);
    if (!sampled.success) return { ...sampled, value: curves };
  }
  return { success: true, value: curves };
}
