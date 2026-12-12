import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieConstructionCurve,
  IAutoMovieLoftChain,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { sampleConstructionCurvesSampleRing } from "./sampleConstructionCurvesSampleRing";
import { sampleConstructionCurvesStationsOf } from "./sampleConstructionCurvesStationsOf";

/*
 * The curves of one chain: its sections in layer order, its guides by quarter,
 * then its axis, without any curve left with fewer than two points.
 * Parameter chain: The chain, whose layers give the principal stations in
 * millimetres.
 * Parameter surface: Its lofted surface.
 * Parameter phases: Samples per ring, a multiple of four.
 * Parameter steps: Subdivisions of each station interval.
 * Parameter blamed: Whether a diagnostic names this chain, which flags every curve
 * from the start.
 * Returns: The chain's curves in metres.
 */
export function sampleConstructionCurvesSampleChain(
  chain: IAutoMovieLoftChain,
  surface: IAutoMovieSolidSurface,
  phases: number,
  steps: number,
  blamed: boolean,
): IAutoMovieResult<IAutoMovieConstructionCurve[], IAutoMovieGeometryError> {
  /*
   * Lowest owned station, mm: the surface's own bound, else the first layer.
   */
  const low: number | undefined = surface.domain?.[0] ?? chain.layers[0]?.y;

  /*
   * Highest owned station, mm: the surface's own bound, else the last layer.
   */
  const high: number | undefined =
    surface.domain?.[1] ?? chain.layers[chain.layers.length - 1]?.y;
  if (low === undefined || high === undefined || low > high)
    return {
      ...refuseGeometry("surface", `sampleAutoMovieConstructionCurves: chain "${chain.name}" owns no station range, from ${low} to ${high}`),
      value: [],
    };

  /*
   * Ascending stations of the guides and the axis, and per station its layer
   * ordinal or -1.
   */
  const [stations, ordinals]: [number[], number[]] = sampleConstructionCurvesStationsOf(
    chain.layers,
    low,
    high,
    steps,
  );

  /*
   * Section rings met so far, which is layer order because stations ascend.
   */
  const sections: IAutoMovieConstructionCurve[] = [];

  /*
   * The four rails, by quarter.
   */
  const guides: IAutoMovieConstructionCurve[] = [0, 1, 2, 3].map(
    (quarter: number): IAutoMovieConstructionCurve => ({
      id: `${chain.name}/guide/${quarter}`,
      kind: "guide",
      part: chain.name,
      closed: false,
      points: [],
      flagged: blamed,
    }),
  );

  /*
   * The centroid line of the sampled rings.
   */
  const axis: IAutoMovieConstructionCurve = {
    id: `${chain.name}/axis`,
    kind: "axis",
    part: chain.name,
    closed: false,
    points: [],
    flagged: blamed,
  };

  /*
   * The current station's ring in metres, flat xyz; reused across stations.
   */
  const ring: Float64Array = new Float64Array(3 * phases);
  function available(): IAutoMovieConstructionCurve[] {
    return [...sections, ...guides, axis].filter(
      (curve: IAutoMovieConstructionCurve): boolean => curve.points.length >= 6,
    );
  }
  for (let s: number = 0; s < stations.length; ++s) {
    const sampled = sampleConstructionCurvesSampleRing(surface, stations[s]!, ring);
    if (!sampled.success) return { ...sampled, value: available() };

    // A principal layer station publishes its whole ring as a section.
    if (ordinals[s]! >= 0) {
      /*
       * The ring's samples in phase order.
       */
      const points: number[] = Array.from(ring);
      sections.push({
        id: `${chain.name}/section/${ordinals[s]}`,
        kind: "section",
        part: chain.name,
        closed: true,
        points,
        flagged: blamed,
      });
    }

    // Every station extends each rail by the ring's sample at that rail's quarter.
    for (let quarter: number = 0; quarter < 4; ++quarter) {
      /*
       * Offset of the quarter's sample in the ring.
       */
      const at: number = 3 * quarter * (phases / 4);

      /*
       * The rail this quarter extends.
       */
      const guide: IAutoMovieConstructionCurve = guides[quarter]!;
      guide.points.push(ring[at]!, ring[at + 1]!, ring[at + 2]!);
    }

    /*
     * Sum of the ring's samples per axis.
     */
    const sum: [number, number, number] = [0, 0, 0];
    for (let k: number = 0; k < phases; ++k) {
      sum[0] += ring[3 * k]!;
      sum[1] += ring[3 * k + 1]!;
      sum[2] += ring[3 * k + 2]!;
    }
    axis.points.push(sum[0] / phases, sum[1] / phases, sum[2] / phases);
  }
  return { success: true, value: available() };
}
