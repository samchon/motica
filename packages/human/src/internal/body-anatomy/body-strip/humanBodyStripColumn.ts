import {
  AutoMovieEngineSolidVector,
  AutoMovieEngineSplineCurve,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieHumanBodyStrip,
  IAutoMovieHumanSurfaceAppendage,
  IAutoMovieLoftChain,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanSeamSquare } from "../../seam/seam/humanSeamSquare";
import { humanBodyStripAcross } from "./humanBodyStripAcross";
import { humanBodyStripJet } from "./humanBodyStripJet";
import { humanBodyStripSurface } from "./humanBodyStripSurface";

import { humanBodyStripMetric } from "./humanBodyStripMetric";
import { humanBodyStripStation } from "./humanBodyStripStation";

/**
 * The column at ring phase u: the appendage's end point and outward
 * station derivatives, the root loop's base point and its derivatives
 * across the loop away from the hole, and the edge length.
 */
export function humanBodyStripColumn(
  base: IAutoMovieLoftChain,
  appendage: IAutoMovieLoftChain,
  root: IAutoMovieHumanSurfaceAppendage,
  u: number,
  sense: number,
): IAutoMovieResult<IAutoMovieHumanBodyStrip.IColumn, IAutoMovieGeometryError, null> {
  const warnings: IAutoMovieGeometryError[] = [];
  const end: number =
    root.end === "bottom"
      ? appendage.layers[0]!.y
      : appendage.layers[appendage.layers.length - 1]!.y;
  const outward: number = root.end === "bottom" ? -1 : 1;
  const appendagePoint: ReturnType<typeof humanBodyStripSurface> = humanBodyStripSurface(appendage, end, u);
  if (appendagePoint.warnings !== undefined) warnings.push(...appendagePoint.warnings);
  if (!appendagePoint.success) return { ...appendagePoint, warnings };
  const A: AutoMovieVector3Tuple = appendagePoint.value;
  const appendageJet: ReturnType<typeof humanBodyStripStation> = humanBodyStripStation(appendage, end, u, outward, A);
  if (appendageJet.warnings !== undefined) warnings.push(...appendageJet.warnings);
  if (!appendageJet.success) return { ...appendageJet, warnings };
  const [s, remainder, ds, dr]: ReturnType<typeof AutoMovieEngineSplineCurve.evaluate> = AutoMovieEngineSplineCurve.evaluate(
    root.root,
    root.root.length / 2,
    u,
  );
  // A loop winding round the base's cap pole turns its phase once.
  const winding: number = root.winding ?? 0;
  const t: number = remainder + winding * u;
  const dt: number = dr + winding;
  const basePoint: ReturnType<typeof humanBodyStripSurface> = humanBodyStripSurface(base, s, t);
  if (basePoint.warnings !== undefined) warnings.push(...basePoint.warnings);
  if (!basePoint.success) return { ...basePoint, warnings };
  const C: AutoMovieVector3Tuple = basePoint.value;

  // Chart direction across the loop, away from its inside: the tangent
  // (dt, ds) in (phase, station) turned clockwise, (ds, -dt), made square
  // to the loop on the skin by the base's metric (rule J4 with alpha 1).
  // Turned in the chart alone, it stood far off square wherever phase and
  // station differ in scale, and swung through a right angle within 1e-4
  // rad of the loop's station extremes.
  const sampledBaseJet: ReturnType<typeof humanBodyStripJet> = humanBodyStripJet(base, s, t);
  if (sampledBaseJet.warnings !== undefined) warnings.push(...sampledBaseJet.warnings);
  if (!sampledBaseJet.success) return { ...sampledBaseJet, warnings };
  const baseMetric: ReturnType<typeof humanBodyStripMetric> = humanBodyStripMetric(base, s, t, sampledBaseJet.value);
  if (baseMetric.warnings !== undefined) warnings.push(...baseMetric.warnings);
  if (!baseMetric.success) return { ...baseMetric, warnings };
  const [wt, ws]: ReturnType<typeof humanSeamSquare> = humanSeamSquare(
    baseMetric.value,
    [sense * ds, -sense * dt],
    [dt, ds],
  );
  const baseJet: ReturnType<typeof humanBodyStripAcross> = humanBodyStripAcross(base, s, t, wt, ws, sampledBaseJet.value);
  if (baseJet.warnings !== undefined) warnings.push(...baseJet.warnings);
  if (!baseJet.success) return { ...baseJet, warnings };
  return {
    success: true,
    warnings,
    value: {
      A,
      a1: appendageJet.value.tangent,
      a2: appendageJet.value.curvature,
      C,
      c1: baseJet.value.tangent,
      c2: baseJet.value.curvature,
      l: root.reach * Math.hypot(...AutoMovieEngineSolidVector.sum(C, AutoMovieEngineSolidVector.scale(A, -1))),
    },
  };
}
