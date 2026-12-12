import type {
  IAutoMovieEnvironmentModule,
  IAutoMovieError,
  IAutoMovieResult,
  IAutoMoviePlanarPoint,
  IAutoMovieTerrainRecipe,
  IAutoMovieVector3,
} from "@automovie/interface";

import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { ITerrainGradePad } from "./ITerrainGradePad";
import type { ITerrainGradePath } from "./ITerrainGradePath";
import type { ITerrainGradePoint } from "./ITerrainGradePoint";
import type { ITerrainGradeSegment } from "./ITerrainGradeSegment";

/**
 * Resolve waypoint heights, plateau entrances and the grade along each
 * successive segment.
 *
 * @param context The terrain's world placement and anchor lookup.
 * @param name The path's recipe key.
 * @param recipe The authored path.
 * @param base The ungraded world-height sampler.
 * @param padAt The pad whose apron covers a plan point, if any.
 * @returns The path's world waypoints, their anchoring and its segments.
 */
export function prepareTerrainGradePath(
  context: IAutoMovieEnvironmentModule.IContext,
  name: string,
  recipe: IAutoMovieTerrainRecipe.IPath,
  base: (point: ITerrainGradePoint) => number,
  padAt: (point: IAutoMoviePlanarPoint) => ITerrainGradePad | undefined,
): IAutoMovieResult<ITerrainGradePath, IAutoMovieError, null> {
  const id: string = `${context.id}/paths/${name}`;
  const errors: IAutoMovieError[] = [];
  const warnings: IAutoMovieError[] = [];
  function refuse(axis: string, value: unknown, reason: string, fix: string): void {
    errors.push(createArchetypeError({
      archetype: context.id, kind: "site", axis, path: `$input.paths[${JSON.stringify(name)}].${axis}`, value, reason, fix,
    }));
  }
  const radius: number = recipe.width / 2;
  const shoulder: number = recipe.shoulder ?? radius;
  const maxSlope: number | undefined = recipe.maxSlope;
  if (
    recipe.points.length < 2 ||
    radius <= 0 ||
    shoulder <= 0 ||
    (maxSlope !== undefined && maxSlope < 0)
  ) {
    const axis: keyof IAutoMovieTerrainRecipe.IPath = recipe.points.length < 2 ? "points" : radius <= 0 ? "width" : shoulder <= 0 ? "shoulder" : "maxSlope";
    refuse(axis, recipe[axis], `Terrain path "${id}" requires at least two waypoints, positive widths and any slope limit to be nonnegative.`, "Use two or more waypoints, positive widths and a nonnegative limit.");
    return { success: false, value: null, errors, warnings };
  }
  const fixed: boolean[] = [];
  const points: IAutoMovieVector3[] = [];
  for (const [index, point] of recipe.points.entries()) {
      const origin: IAutoMovieVector3 = context.frame.translation;
      // A tagged or saved untagged anchor waypoint names its anchor, which a local point never has.
      const resolved: ReturnType<typeof context.anchor> | undefined = point.anchor === undefined ? undefined : context.anchor(point.anchor);
      warnings.push(...(resolved?.warnings ?? []));
      if (resolved?.success === false) {
        errors.push(...resolved.errors);
        continue;
      }
      const anchored: IAutoMovieVector3 | undefined = resolved?.value.translation;
      const x: number =
        point.anchor !== undefined ? anchored!.x : origin.x + point.x;
      const z: number =
        point.anchor !== undefined ? anchored!.z : origin.z + point.z;
      const pad: ITerrainGradePad | undefined = padAt({ x, y: z });
      const y: number = anchored?.y ?? pad?.height ?? base({ x, z });
      if (pad !== undefined && anchored !== undefined && y !== pad.height)
        refuse(`points[${index}].anchor`, point.anchor, `Terrain path "${id}" waypoint ${index} conflicts with the level of "${pad.id}".`, "Place the anchor at the pad height.");
      fixed.push(anchored !== undefined || pad !== undefined);
      points.push({ x, y, z });
  }
  if (errors.length !== 0) return { success: false, value: null, errors, warnings };
  const segments: ITerrainGradeSegment[] = [];
  for (const [index, from] of points.entries()) {
    const to: IAutoMovieVector3 | undefined = points[index + 1];
    if (to === undefined) break;
    const length: number = Math.hypot(to.x - from.x, to.z - from.z);
    if (length <= 0) {
      refuse(`points[${index + 1}]`, recipe.points[index + 1], `Terrain path "${id}" segment ${index} has no horizontal run.`, "Separate adjacent waypoints horizontally.");
      continue;
    }
    const landing: number = Math.min(radius, length / 4);
    const fromLanding: number = fixed[index] ? landing : 0;
    const toLanding: number = fixed[index + 1] ? landing : 0;
    const required: number =
      Math.abs(to.y - from.y) / (length - fromLanding - toLanding);
    if (maxSlope !== undefined && required > maxSlope)
      refuse("maxSlope", maxSlope, `Terrain path "${id}" segment ${index} requires slope ${required} between its waypoint constraints (limit ${maxSlope}).`, "Lengthen the run or reduce the elevation change.");
    segments.push({ from, to, length, fromLanding, toLanding });
  }
  if (errors.length !== 0) return { success: false, value: null, errors, warnings };
  return { success: true, value: { id, name, points, fixed, segments, radius, shoulder, maxSlope }, warnings };
}
