import { AutoMovieEnginePlanarGeometry } from "@automovie/engine";
import type {
  IAutoMovieEnvironmentModule,
  IAutoMovieError,
  IAutoMoviePlanarPoint,
  IAutoMovieResult,
  IAutoMovieTerrainRecipe,
  IAutoMovieVector3,
} from "@automovie/interface";

import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { ITerrainGradePad } from "./ITerrainGradePad";
import type { ITerrainGradePath } from "./ITerrainGradePath";
import type { ITerrainGradePoint } from "./ITerrainGradePoint";
import type { ITerrainGrades } from "./ITerrainGrades";
import { measureTerrainPathGrade } from "./measureTerrainPathGrade";
import { measureTerrainRingDistance } from "./measureTerrainRingDistance";
import { prepareTerrainGradePad } from "./prepareTerrainGradePad";
import { prepareTerrainGradePath } from "./prepareTerrainGradePath";
import { taperTerrainShoulder } from "./taperTerrainShoulder";

/**
 * Resolve grade authority before sampling any terrain cells.
 *
 * Pads first reserve a level apron over half their declared shoulder. Paths
 * take heights from that plan, or from a named frame that pins the exact
 * waypoint. A pinned waypoint gets a short level landing on each incident
 * segment. Adjacent shoulders use smoothstep falloff.
 *
 * @param context The terrain's world placement and environment-relative anchor
 *   lookup.
 * @param recipe Widths, ordered local plan coordinates, and named heights for
 *   the parcel.
 * @param base The finite, ungraded world-height sampler.
 * @returns Resolved paths and an evaluator for the shared ground lattice.
 *   Overlapping grades or aprons at different heights refuse the plan.
 */
export function prepareTerrainGrades(
  context: IAutoMovieEnvironmentModule.IContext,
  recipe: IAutoMovieTerrainRecipe,
  base: (point: ITerrainGradePoint) => number,
): IAutoMovieResult<ITerrainGrades, IAutoMovieError, null> {
  const origin: IAutoMovieVector3 = context.frame.translation;
  const warnings: Set<IAutoMovieError> = new Set();
  const errors: Set<IAutoMovieError> = new Set();
  function collect<T>(prepared: IAutoMovieResult<T, IAutoMovieError, null>, values: T[]): void {
    for (const warning of prepared.warnings ?? []) warnings.add(warning);
    if (prepared.success) values.push(prepared.value);
    else for (const error of prepared.errors) errors.add(error);
  }
  const pads: ITerrainGradePad[] = [];
  for (const [name, pad] of Object.entries(recipe.pads ?? {}))
    collect(prepareTerrainGradePad(context, recipe.size, "pads", name, pad), pads);
  const grades: ITerrainGradePad[] = [...pads];
  for (const [name, water] of Object.entries(recipe.water ?? {}))
    collect(prepareTerrainGradePad(context, recipe.size, "water", name, water), grades);
  if (errors.size !== 0) return { success: false, value: null, errors: [...errors], warnings: [...warnings] };
  // An apron is the closed polygon offset by half the shoulder. For disjoint
  // rings, a closest pair on straight edges includes an endpoint: nonparallel
  // lines meet, and parallel edges attain their minimum at an endpoint too.
  // Test both vertex sets so a short edge can lie opposite either long edge.
  for (const [first, a] of grades.entries())
    for (let second: number = first + 1; second < grades.length; ++second) {
      const b: ITerrainGradePad = grades[second]!;
      if (a.height === b.height) continue;
      const overlap: boolean = AutoMovieEnginePlanarGeometry.polygonsOverlap(a.outline, b.outline);
      const radius: number = a.shoulder / 2 + b.shoulder / 2;
      if (!overlap &&
          !a.outline.some((point: IAutoMoviePlanarPoint): boolean => measureTerrainRingDistance(point, b.outline) <= radius) &&
          !b.outline.some((point: IAutoMoviePlanarPoint): boolean => measureTerrainRingDistance(point, a.outline) <= radius))
        continue;
      const family: string = second < pads.length ? "pads" : "water";
      const name: string = b.id.slice(context.id.length + family.length + 2);
      errors.add(createArchetypeError({
        archetype: context.id, kind: "site", axis: family,
        path: `$input.${family}[${JSON.stringify(name)}]`, value: b.height,
        reason: `Terrain ${overlap ? "grades" : "aprons"} "${a.id}" and "${b.id}" overlap at different heights.`,
        fix: "Separate the level areas or give them a common height.",
      }));
    }
  if (errors.size !== 0) return { success: false, value: null, errors: [...errors], warnings: [...warnings] };

  function padAt(point: IAutoMoviePlanarPoint): ITerrainGradePad | undefined {
    return grades.find((pad: ITerrainGradePad): boolean =>
      measureTerrainRingDistance(point, pad.outline) <= pad.shoulder / 2,
    );
  }

  const paths: ITerrainGradePath[] = [];
  for (const [name, path] of Object.entries(recipe.paths ?? {}))
    collect(prepareTerrainGradePath(context, name, path, base, padAt), paths);
  if (errors.size !== 0) return { success: false, value: null, errors: [...errors], warnings: [...warnings] };
  const holes: IAutoMoviePlanarPoint[][] = (recipe.holes ?? []).map(
    (
      ring: readonly IAutoMovieTerrainRecipe.IXzPoint[],
    ): IAutoMoviePlanarPoint[] =>
      ring.map(
        ({
          x,
          z,
        }: IAutoMovieTerrainRecipe.IXzPoint): IAutoMoviePlanarPoint => ({
          x: origin.x + x,
          y: origin.z + z,
        }),
      ),
  );
  const levels: number[] = grades.map(
    (pad: ITerrainGradePad): number => pad.height,
  );
  let featureSize: number = Infinity;
  for (const pad of grades)
    featureSize = Math.min(featureSize, pad.shoulder / 2);
  for (const path of paths) {
    featureSize = Math.min(featureSize, path.radius, path.shoulder);
    for (const segment of path.segments) {
      if (segment.fromLanding > 0)
        featureSize = Math.min(featureSize, segment.fromLanding);
      if (segment.toLanding > 0)
        featureSize = Math.min(featureSize, segment.toLanding);
    }
    for (const point of path.points) levels.push(point.y);
  }
  const value: ITerrainGrades = {
    featureSize,
    commonLevel: levels.every((level: number): boolean => level === levels[0])
      ? levels[0]
      : undefined,
    paths,
    cuts: pads
      .filter((pad: ITerrainGradePad): boolean => pad.cut)
      .map((pad: ITerrainGradePad): IAutoMovieVector3[] =>
        pad.outline.map(
          (point: IAutoMoviePlanarPoint): IAutoMovieVector3 => ({
            x: point.x,
            y: 0,
            z: point.y,
          }),
        ),
      ),
    height: ({ x, z }: ITerrainGradePoint): number => {
      const point: IAutoMoviePlanarPoint = { x, y: z };
      const fixed: ITerrainGradePad | undefined = padAt(point);
      if (fixed !== undefined) return fixed.height;

      // Uncovered fractions multiply (Porter and Duff, Compositing Digital
      // Images, SIGGRAPH 1984, §4.1). Target heights retain their weighted mean.
      let coverage: number = 0;
      let weight: number = 0;
      let total: number = 0;
      for (const pad of grades) {
        const w: number = taperTerrainShoulder(
          (measureTerrainRingDistance(point, pad.outline) - pad.shoulder / 2) /
            (pad.shoulder / 2),
        );
        coverage += (1 - coverage) * w;
        weight += w;
        total += w * pad.height;
      }
      for (const path of paths) {
        const [distance, level]: readonly [number, number] =
          measureTerrainPathGrade(point, path);
        const w: number = taperTerrainShoulder(
          (distance - path.radius) / path.shoulder,
        );
        coverage += (1 - coverage) * w;
        weight += w;
        total += w * level;
      }
      const ground: number = base({ x, z });
      if (weight === 0) return ground;
      return ground + coverage * (total / weight - ground);
    },
    protectedArea: (
      center: IAutoMoviePlanarPoint,
      radius: number,
    ): string | null => {
      for (const pad of grades)
        if (measureTerrainRingDistance(center, pad.outline) <= radius)
          return pad.id;
      for (const path of paths)
        if (measureTerrainPathGrade(center, path)[0] <= path.radius + radius)
          return path.id;
      const hole: number = holes.findIndex(
        (outline: IAutoMoviePlanarPoint[]): boolean =>
          measureTerrainRingDistance(center, outline) <= radius,
      );
      return hole === -1 ? null : `${context.id}/holes/${hole}`;
    },
  };
  return { success: true, value, warnings: [...warnings] };
}
