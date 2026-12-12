import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftChain,
  IAutoMovieLoftContract,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieEngineStationHermite } from "../../geometry/AutoMovieEngineStationHermite";
import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { FINITE } from "../loft/engineLoftContract/FINITE";
import { jet } from "../loft/engineLoftContract/jet";
import { splineGap } from "../loft/engineLoftContract/splineGap";
import { stations } from "../loft/engineLoftContract/stations";
import { finish } from "../loft/engineLoftSectionConnect/finish";
import { validate as validateSection } from "../loft/engineLoftSectionSource/validate";
import { readLoftSeamCurvatures } from "../loft/loftSeamSpline/readLoftSeamCurvatures";
import { readLoftSeamSlopes } from "../loft/loftSeamSpline/readLoftSeamSlopes";
import { validate as validateFrame } from "../surface-frame/engineLoftFrameSource/validate";

/**
 * Give every layer of a chain the C2 station jets of the natural spline through
 * its coefficients, lifts and stated planes, keeping the listed layers and
 * section-sourced layers as they are.
 */
export function continueSeamStations(
  chain: IAutoMovieLoftChain,
  keep: readonly number[],
): IAutoMovieResult<IAutoMovieLoftChain, IAutoMovieGeometryError, null> {
  const rows: readonly IAutoMovieLoftChain.ILayer[] = chain.layers;
  const t: IAutoMovieLoftContract.IStations = stations(
    chain.name,
    rows.map((l: IAutoMovieLoftChain.ILayer): number => l.y),
    splineGap(rows.map((l: IAutoMovieLoftChain.ILayer): number => l.y)),
  );
  const kept: Set<number> = new Set(keep);
  for (const [index, layer] of rows.entries())
    if (kept.has(index) && layer.curvatures === undefined && layer.sectionSource === undefined)
      return refuseGeometry("surface", `Kept layer ${index} of ${chain.name} carries no curvatures`, {
        path: `$input.chain.layers[${index}].curvatures`,
        value: layer.y,
      });
  for (let q: number = 0; q + 1 < rows.length; q++) {
    const validated = validateSection(chain, q, q + 1);
    if (!validated.success) return validated;
  }
  const native: boolean = chain.nativeSource !== undefined;
  const coefficientSources: boolean =
    native ||
    rows.every(
      (l: IAutoMovieLoftChain.ILayer): boolean =>
        l.coefficientSource !== undefined,
    );
  const values: number[][] = coefficientSources
    ? []
    : rows.map((l: IAutoMovieLoftChain.ILayer): number[] => [
        ...l.coefficients,
      ]);
  const cM: number[][] = coefficientSources
    ? []
    : readLoftSeamCurvatures(t, values);
  const cS: number[][] = coefficientSources
    ? []
    : readLoftSeamSlopes(t, values, cM);

  // A lift absent on a layer is zero there, as the chain reads it.
  const lifted: boolean = rows.some(
    (l: IAutoMovieLoftChain.ILayer): boolean => l.lift !== undefined,
  );
  const lifts: number[][] = rows.map(
    (l: IAutoMovieLoftChain.ILayer): number[] =>
      l.lift !== undefined
        ? [...l.lift]
        : new Array<number>(l.coefficients.length / 2).fill(0),
  );
  const lS: number[][] = lifted
    ? readLoftSeamSlopes(t, lifts, readLoftSeamCurvatures(t, lifts))
    : [];

  // Planes move by the spline only when every layer states its plane.
  const framed: boolean = rows.every(
    (l: IAutoMovieLoftChain.ILayer): boolean => l.frame !== undefined,
  );
  const planeSpline: boolean =
    framed &&
    rows.some(
      (l: IAutoMovieLoftChain.ILayer): boolean => l.frameSource === undefined,
    );
  const planes: number[][] = planeSpline
    ? rows.map((l: IAutoMovieLoftChain.ILayer): number[] =>
        AutoMovieEngineStationHermite.flat(l.frame!),
      )
    : [];
  const pM: number[][] = planeSpline ? readLoftSeamCurvatures(t, planes) : [];
  const pS: number[][] = planeSpline ? readLoftSeamSlopes(t, planes, pM) : [];

  const layers: IAutoMovieLoftChain.ILayer[] = [];
  for (const [k, layer] of rows.entries()) {
    const frame = validateFrame(layer);
    if (!frame.success) return frame;
    if (kept.has(k) || layer.sectionSource !== undefined) {
      layers.push(layer);
      continue;
    }
    const coefficientSlopes: number[] =
      !native && layer.coefficientSource === undefined ? cS[k]! : layer.slopes;
    const coefficientCurvatures: number[] | undefined =
      !native && layer.coefficientSource === undefined ? cM[k]! : layer.curvatures;
    if (coefficientCurvatures === undefined && !native)
      return refuseGeometry("surface", "A retained coefficient source carries no station curvatures", {
        path: `$input.chain.layers[${k}].curvatures`,
        value: layer.y,
      });
    jet(chain.name + " layer " + k + " slopes", coefficientSlopes, FINITE);
    if (coefficientCurvatures !== undefined)
      jet(
        chain.name + " layer " + k + " curvatures",
        coefficientCurvatures,
        FINITE,
      );
    layers.push({
      ...layer,
      slopes: coefficientSlopes,
      curvatures: coefficientCurvatures,
      ...(lifted ? { lift: lifts[k]!, liftSlopes: lS[k]! } : {}),
      ...(planeSpline && layer.frameSource === undefined
        ? {
            frameSlopes: AutoMovieEngineStationHermite.unflat(pS[k]!),
            frameCurvatures: AutoMovieEngineStationHermite.unflat(pM[k]!),
          }
        : {}),
    });
  }
  return finish({ ...chain, layers });
}
