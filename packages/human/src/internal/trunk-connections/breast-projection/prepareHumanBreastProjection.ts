import { humanCalibratedValue } from "../../result/humanCalibratedValue";
import {
  AutoMovieEngineConstructionPortCurve,
  AutoMovieEngineLoftViewFullSource,
  AutoMovieEngineSolidVector,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionPortLoop,
  IAutoMovieLoftRelief,
  IAutoMovieLoftViewFullSource,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { humanSegmentFrameUnit } from "../../kinematics/segment-frame/humanSegmentFrameUnit";
import type { IHumanBreastProjectionAssembly } from "./IHumanBreastProjectionAssembly";
import type { IHumanBreastProjectionParams } from "./IHumanBreastProjectionParams";
import type { IHumanBreastProjectionPrepared } from "./IHumanBreastProjectionPrepared";
import { buildHumanBreastProjectionNet } from "./buildHumanBreastProjectionNet";
import { buildHumanBreastProjectionWindow } from "./buildHumanBreastProjectionWindow";
import { mirrorHumanBreastRelief } from "./mirrorHumanBreastRelief";

/**
 * Prepare the baseline chest-wall foot origin, anchor height, and bilateral
 * unit-delta trunk reliefs for affine mammary projection scaling (`Derived`
 * affine projection about the loop's lowest axial foot with `ESTIMATE` radial
 * fade margin and grid spacing).
 *
 * @param original Reference body assembly.
 * @param originals Reference loft sources keyed by family name.
 * @param params Injectable projection margin and relief grid spacing.
 * @returns Prepared origin, anchor height, and bilateral unit nets.
 */
export function prepareHumanBreastProjection(
  original: IHumanBreastProjectionAssembly,
  originals: ReadonlyMap<string, IAutoMovieViewPart>,
  params: Pick<
    IHumanBreastProjectionParams,
    "margin" | "netStationMm" | "netPhaseRad"
  >,
): IHumanBreastProjectionPrepared {
  const trunk: IAutoMovieViewPart | undefined = originals.get(
    original.body.trunk.name,
  );
  if (trunk === undefined)
    throw new Error("breast projection: original trunk source is absent");
  const reader: IAutoMovieLoftViewFullSource.IReader =
    humanCalibratedValue(AutoMovieEngineLoftViewFullSource.create(trunk));

  const centres: readonly AutoMovieVector3Tuple[] =
    original.body.breast.centres;
  if (centres.length < 2)
    throw new Error("breast projection: breast path has fewer than two centres");
  const root: AutoMovieVector3Tuple = centres[0]!;
  const tip: AutoMovieVector3Tuple = centres[1]!;
  const a: AutoMovieVector3Tuple = humanSegmentFrameUnit(
    AutoMovieEngineSolidVector.sub(tip, root),
  );
  function height(s: number, t: number): number {
    return AutoMovieEngineSolidVector.dot(
      AutoMovieEngineSolidVector.sub(
        humanCalibratedValue(reader.point(s, t)) as AutoMovieVector3Tuple,
        root,
      ),
      a,
    );
  }

  const loop: IAutoMovieConstructionPortLoop = original.roots.breast[0];
  const count: number | undefined = loop.shape?.length;
  if (count === undefined)
    throw new Error("breast projection: breast loop has no column shares");
  const charted: ReturnType<typeof AutoMovieEngineConstructionPortCurve.chart> =
    AutoMovieEngineConstructionPortCurve.chart(loop, count);
  const heights: number[] = charted.addresses.map(
    ([s, t]: [number, number]): number => height(s, t),
  );
  const origin: number = Math.min(...heights);
  const weight: (s: number, t: number) => number =
    buildHumanBreastProjectionWindow(loop, params.margin);
  const left: IAutoMovieLoftRelief = buildHumanBreastProjectionNet(
    "trunk.breast.projection",
    loop,
    (s: number, t: number): number => {
      const w: number = weight(s, t);
      return w === 0 ? 0 : w * (height(s, t) - origin);
    },
    params,
    params.margin,
  );
  left.axis = [a[0], a[1], a[2]];
  const right: IAutoMovieLoftRelief = mirrorHumanBreastRelief(
    left,
    "trunk.breast.projection.twin",
  );
  return {
    origin,
    anchor: heights[0]! - origin,
    nets: [left, right],
  };
}
