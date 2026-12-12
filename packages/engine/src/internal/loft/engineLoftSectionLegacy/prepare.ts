import type {
  IAutoMovieLoftChain,
  IAutoMovieLoftCoefficientSource,
  IAutoMovieLoftSectionLegacy,
  IAutoMovieStationHermite,
} from "@automovie/interface";

import { controls } from "../engineLoftCoefficientSource/controls";
import { weights as coefficientWeights } from "../engineLoftCoefficientSource/weights";
import { AutoMovieEngineStationHermite } from "../../../geometry/AutoMovieEngineStationHermite";
import { readLoftChainLayerBracket } from "../loftChainSampling";

/**
 * Prepare the spline basis rows of a station, to order 0 or 2.
 *
 * Throws for a chain without a spline basis.
 */
export function prepare(
  chain: IAutoMovieLoftChain,
  station: number,
  order: 0 | 2,
): IAutoMovieLoftSectionLegacy.IPrepared {
  if (chain.basis !== "spline")
    throw new Error(
      "A mixed continuation requires the existing complete spline basis.",
    );
  const [lo, hi]: [number, number] = readLoftChainLayerBracket(chain, station);
  const a: IAutoMovieLoftChain.ILayer = chain.layers[lo]!;
  const b: IAutoMovieLoftChain.ILayer = chain.layers[hi]!;
  const H: number = b.y - a.y;
  const u: number = Math.min(1, Math.max(0, (station - a.y) / H));
  const source: IAutoMovieLoftCoefficientSource.IControls | null =
    controls(chain, station);
  const quintic: boolean =
    a.curvatures !== undefined && b.curvatures !== undefined;
  const first: IAutoMovieStationHermite.IEnd = source?.a ?? {
    value: a.coefficients,
    slope: a.slopes,
    ...(quintic ? { curvature: a.curvatures! } : {}),
  };
  const last: IAutoMovieStationHermite.IEnd = source?.b ?? {
    value: b.coefficients,
    slope: b.slopes,
    ...(quintic ? { curvature: b.curvatures! } : {}),
  };
  const rows: number[][] = (order === 0 ? [0] : [0, 1, 2]).map(
    (derivative: number): number[] =>
      AutoMovieEngineStationHermite.combine(
        first,
        last,
        source === null
          ? AutoMovieEngineStationHermite.weights(
              u,
              H,
              derivative as 0 | 1 | 2,
              quintic,
            )
          : coefficientWeights(
              source,
              derivative as 0 | 1 | 2,
            ),
      ),
  );
  if (!rows.every((row: number[]): boolean => row.length === 2 * chain.order))
    throw new Error("The requested legacy basis rows are incomplete.");
  return order === 0
    ? { kind: "value", order: chain.order, rows: [rows[0]!] }
    : {
        kind: "jet",
        order: chain.order,
        rows: [rows[0]!, rows[1]!, rows[2]!],
      };
}
