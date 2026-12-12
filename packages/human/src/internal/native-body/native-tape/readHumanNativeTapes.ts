import {
  AutoMovieEngineConstruction,
  AutoMovieEngineLoftViewFullSource,
  AutoMovieEngineMath,
} from "@automovie/engine";
import type {
  IAutoMovieConstructionProfileSource,
  IAutoMovieGeometryError,
  IAutoMovieHumanF1Engineering,
  IAutoMovieLoftSectionFrame,
  IAutoMovieLoftViewFullSource,
  IAutoMovieResult,
  IAutoMovieVector3,
  IAutoMovieViewPart,
} from "@automovie/interface";

import type { AutoMovieHumanF1NativeTape } from "../../../generation/AutoMovieHumanF1NativeTape";
import type { IHumanNativeTapeParams } from "./IHumanNativeTapeParams";

/**
 * Measure taut anatomical circumferences (mm) directly from bare trunk and
 * breast native sources without lofting or meshing.
 *
 * Mathematical and anatomical basis (`Source` ISO 8559-1 + `Derived`):
 * - Each horizontal trunk section is sampled on `phases >= 32` uniform angles
 *   from the bare trunk source (`reliefs: undefined`), and its taut tape
 *   circumference is computed as the Euclidean perimeter of its 2D convex hull
 *   in the horizontal `(x, z)` plane (bridging concavities as a physical tape
 *   does).
 * - The bust plane is placed dynamically at the `y` coordinate of the breast
 *   cap's most anterior sampled point (`max x`), intersected against both
 *   bilateral breast caps via bracketed root finding, and combined with the
 *   trunk ring at that station into one taut bust convex hull.
 * - Refuses invalid sampling counts, empty revisions, non-horizontal trunk
 *   axes, or bust planes outside the trunk source domain.
 */
export function readHumanNativeTapes(
  parts: AutoMovieHumanF1NativeTape.IReadParts,
  revision: string,
  phases: number,
  params: IHumanNativeTapeParams,
  report?: (counts: AutoMovieHumanF1NativeTape.IReadReportCounts) => void,
): IAutoMovieHumanF1Engineering.IReading {
  if (phases < 32 || revision.length === 0)
    throw new Error(
      "native tape needs a source revision and at least 32 angular samples",
    );
  if (
    params.longitudinalIntervals < 4 ||
    !(params.rootTolerance > 0) ||
    params.maxRootIterations < 1
  )
    throw new Error("native tape requires valid sampling and root parameters");
  const began: number = performance.now();
  let sourcePreparations: number = 0;
  let pointCalls: number = 0;
  let stationPreparations: number = 0;
  try {
    function requireValue<T>(result: IAutoMovieResult<T, IAutoMovieGeometryError, null>): T {
      if (!result.success)
        throw new Error(result.errors.map((error: IAutoMovieGeometryError): string => error.reason).join("\n"));
      return result.value;
    }
    function prepare(
      part: IAutoMovieViewPart,
    ): (s: number, t: number) => IAutoMovieVector3 {
      const native: IAutoMovieConstructionProfileSource = requireValue(
        AutoMovieEngineConstruction.constructionNativeProfile(part, {
          material: params.materialTag,
          binding: revision + ":" + part.name,
          revisions: {
            source: revision,
            constraints: revision + ":tape",
            topology: revision + ":native-loop",
          },
        }),
      );
      sourcePreparations++;
      const curve: IAutoMovieConstructionProfileSource.ICurve | undefined =
        native.curves.values().next().value;
      if (curve === undefined)
        throw new Error("bare native curve missing: " + part.name);
      let latest: number | undefined;
      return (s: number, t: number): IAutoMovieVector3 => {
        pointCalls++;
        if (latest !== s) {
          stationPreparations++;
          latest = s;
        }
        const p: IAutoMovieConstructionProfileSource.ILocalVector =
          requireValue(curve.point(s, t));
        const f: IAutoMovieLoftSectionFrame = part.axis.at(s);
        return {
          x: f.origin[0] + p.u * f.u[0] + p.v * f.v[0],
          y: f.origin[1] + p.u * f.u[1] + p.v * f.v[1],
          z: f.origin[2] + p.u * f.u[2] + p.v * f.v[2],
        };
      };
    }
    const skin: IAutoMovieLoftViewFullSource.IReader = requireValue(
      AutoMovieEngineLoftViewFullSource.create({
        ...parts.trunk,
        reliefs: undefined,
      }),
    );
    sourcePreparations++;
    const breast: (s: number, t: number) => IAutoMovieVector3 = prepare(
      parts.breast,
    );
    function ring(s: number): IAutoMovieVector3[] {
      const at = requireValue(skin.pointAt(s));
      return Array.from(
        { length: phases },
        (_: unknown, k: number): IAutoMovieVector3 => {
          pointCalls++;
          const [x, y, z] = requireValue(
            at((2 * Math.PI * k) / phases),
          );
          return { x, y, z };
        },
      );
    }
    const hullOf: (points: readonly IAutoMovieVector3[]) => IAutoMovieVector3[] =
      AutoMovieEngineMath.prepareConvexHull2D();
    function perimeter(points: IAutoMovieVector3[]): number {
      const hull: IAutoMovieVector3[] = hullOf(points);
      if (hull.length < 3) throw new Error("bare tape hull is not a loop");
      return hull.reduce(
        (sum: number, p: IAutoMovieVector3, k: number): number => {
          const next: IAutoMovieVector3 = hull[(k + 1) % hull.length]!;
          return sum + Math.hypot(next.x - p.x, next.z - p.z);
        },
        0,
      );
    }
    const first: number = parts.breast.stations[0]!;
    const last: number = parts.breast.stations.at(-1)!;
    const intervals: number = params.longitudinalIntervals;
    const addresses: number[] = Array.from(
      { length: intervals + 1 },
      (_: unknown, k: number): number =>
        first + ((last - first) * k) / intervals,
    );
    let apex: IAutoMovieVector3 = breast(first, 0);
    for (const s of addresses)
      for (let k: number = 0; k < phases; k++) {
        const p: IAutoMovieVector3 = breast(s, (2 * Math.PI * k) / phases);
        if (p.x > apex.x) apex = p;
      }
    const frame: IAutoMovieLoftSectionFrame = parts.trunk.axis.at(0);
    const next: IAutoMovieLoftSectionFrame = parts.trunk.axis.at(1);
    const rise: number = next.origin[1] - frame.origin[1];
    if (
      rise <= 0 ||
      Math.abs(frame.u[1]) + Math.abs(frame.v[1]) > 64 * Number.EPSILON
    )
      throw new Error(
        "native tape's trunk requires its declared straight horizontal planes",
      );
    const station: number = (apex.y - frame.origin[1]) / rise;
    if (
      station < parts.trunk.stations[0]! ||
      station > parts.trunk.stations.at(-1)!
    )
      throw new Error("bust plane leaves the trunk source domain");
    const points: IAutoMovieVector3[] = ring(station);
    const bareBust: number = perimeter(points);
    for (let k: number = 0; k < phases; k++) {
      const t: number = (2 * Math.PI * k) / phases;
      for (let j: number = 0; j + 1 < addresses.length; j++) {
        const a: number = addresses[j]!;
        const b: number = addresses[j + 1]!;
        const fa: number = breast(a, t).y - apex.y;
        const fb: number = breast(b, t).y - apex.y;
        if (fa !== 0 && fb !== 0 && fa * fb > 0) continue;
        const s: number =
          fa === 0
            ? a
            : fb === 0
              ? b
              : AutoMovieEngineMath.bracketedRoot(
                  (x: number): number => breast(x, t).y - apex.y,
                  a,
                  b,
                  params.rootTolerance,
                  params.maxRootIterations,
                );
        const p: IAutoMovieVector3 = breast(s, t);
        points.push(p, { x: p.x, y: p.y, z: -p.z });
      }
    }
    return {
      bareBust,
      girths: {
        hip: perimeter(ring(params.wallSites.hip)),
        omphalion: perimeter(ring(params.wallSites.omphalion)),
        underbust: perimeter(ring(params.wallSites.underbust)),
        bust: perimeter(points),
        neck: perimeter(ring(params.wallSites.neck)),
      },
    };
  } finally {
    report?.({
      sourcePreparations,
      pointCalls,
      stationPreparations,
      elapsedMs: performance.now() - began,
    });
  }
}
