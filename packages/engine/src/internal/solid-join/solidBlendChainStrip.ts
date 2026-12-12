import type {
  AutoMovieVector3Tuple,
  IAutoMovieLoftChain,
  IAutoMovieLoftSurfaceJet,
  IAutoMovieSolidBlendChain,
} from "@automovie/interface";

import { AutoMovieEngineLoftJet } from "../../geometry/AutoMovieEngineLoftJet";
import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import { AutoMovieEngineSplineCurve } from "../../geometry/AutoMovieEngineSplineCurve";
import { SOLID_BLEND_CHAIN_LEVEL } from "./SOLID_BLEND_CHAIN_LEVEL";
import { SOLID_BLEND_CHAIN_STILL } from "./SOLID_BLEND_CHAIN_STILL";

export function solidBlendChainStrip(
  name: string,
  columns: IAutoMovieSolidBlendChain.IStripColumns,
  outward: AutoMovieVector3Tuple,
  inner: IAutoMovieSolidBlendChain.IStripInner = [],
): IAutoMovieSolidBlendChain.IStripResult {
  const count: number = columns.length;

  // The station span: the mean chord between the rails.
  let chord: number = 0;
  for (const c of columns)
    chord += Math.hypot(
      ...[0, 1, 2].map(
        (i: number): number => c.end.point[i]! - c.start.point[i]!,
      ),
    );
  const L: number = chord / count;
  if (L <= 0) return null;

  /**
   * Build one layer on the shared physical chord clock.
   *
   * Station derivatives scale by L; `rows` holds each column's point and its
   * two cross derivatives.
   */
  function layer(
    y: number,
    rows: readonly (readonly [
      AutoMovieVector3Tuple,
      AutoMovieVector3Tuple,
      AutoMovieVector3Tuple,
    ])[],
  ): IAutoMovieLoftChain.ILayer {
    /** Read world X/Z ribbon components in the level storage plane. */
    function plane(k: 0 | 1 | 2, by: number): number[] {
      return AutoMovieEngineSplineCurve.interpolate(
        rows.map(
          (
            r: readonly [
              AutoMovieVector3Tuple,
              AutoMovieVector3Tuple,
              AutoMovieVector3Tuple,
            ],
          ): [number, number] => [r[k][0] * by, r[k][2] * by],
        ),
      );
    }

    /** Read the world Y lift along the level frame's normal. */
    function height(k: 0 | 1 | 2, by: number): number[] {
      return AutoMovieEngineSplineCurve.interpolate(
        rows.map(
          (
            r: readonly [
              AutoMovieVector3Tuple,
              AutoMovieVector3Tuple,
              AutoMovieVector3Tuple,
            ],
          ): [number, number] => [r[k][1] * by, 0],
        ),
      ).slice(0, count);
    }
    return {
      y,
      frame: SOLID_BLEND_CHAIN_LEVEL,
      frameSlopes: SOLID_BLEND_CHAIN_STILL,
      frameCurvatures: SOLID_BLEND_CHAIN_STILL,
      coefficients: plane(0, 1),
      slopes: plane(1, 1 / L),
      curvatures: plane(2, 1 / (L * L)),
      lift: height(0, 1),
      liftSlopes: height(1, 1 / L),
      liftCurvatures: height(2, 1 / (L * L)),
    };
  }
  const chain: IAutoMovieLoftChain = {
    name,
    basis: "spline",
    order: count,
    rule: "polar",
    samples: count,
    layers: [
      layer(
        0,
        columns.map(
          (
            c: (typeof columns)[number],
          ): [
            AutoMovieVector3Tuple,
            AutoMovieVector3Tuple,
            AutoMovieVector3Tuple,
          ] => [c.start.point, c.start.first, c.start.second],
        ),
      ),
      ...inner.map(
        (section: {
          t: number;
          jets: readonly [
            AutoMovieVector3Tuple,
            AutoMovieVector3Tuple,
            AutoMovieVector3Tuple,
          ][];
        }): IAutoMovieLoftChain.ILayer => layer(section.t * L, section.jets),
      ),
      layer(
        L,
        columns.map(
          (
            c: (typeof columns)[number],
          ): [
            AutoMovieVector3Tuple,
            AutoMovieVector3Tuple,
            AutoMovieVector3Tuple,
          ] => [c.end.point, c.end.first, c.end.second],
        ),
      ),
    ],
  };

  // A blend is an annulus, not a tube about its storage frame's origin.
  // Its rail continues the start surface's oriented surface. A regular
  // connected strip keeps that sign; one anchor is not a global
  // certificate for the periodic interpolation between columns.
  const sampled = AutoMovieEngineLoftJet.at(chain, 0, 0);
  if (!sampled.success) return null;
  const edge: IAutoMovieLoftSurfaceJet = sampled.value;
  const facing: number = AutoMovieEngineSolidVector.dot(
    AutoMovieEngineSolidVector.cross(edge.s, edge.t),
    outward,
  );
  if (Math.abs(facing) <= 0) return null;
  chain.orientation = facing > 0 ? 1 : -1;
  return { chain, length: L };
}
