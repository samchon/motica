import { AutoMovieEngineProductionValidation } from "@automovie/engine";
import type {
  IAutoMovieError,
  IAutoMovieResult,
  IAutoMovieSpace,
  IAutoMovieSurface,
  IAutoMovieTransform,
  IAutoMovieConstraintValidation,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import { placeEnvironmentHeight as placeHeight } from "./placeEnvironmentHeight";

/**
 * Place authored support patches in a scoped upright rigid world frame.
 *
 * @param id Scoped occurrence id prefixed to the space and surface ids.
 * @param local A support space in metres in the model frame.
 * @param frame The already admitted rigid world frame.
 * @returns The placed support and original findings for a space or surface
 *   that cannot be placed.
 */
export function placeEnvironmentSpace(
  id: string,
  local: IAutoMovieSpace,
  frame: IAutoMovieTransform,
): IAutoMovieResult<IAutoMovieSpace, IAutoMovieError, IAutoMovieSpace | null> {
  const report: IAutoMovieConstraintValidation = AutoMovieEngineProductionValidation.validateSpace(
    { space: local },
  );
  const warnings: IAutoMovieError[] = [...(report.warnings ?? [])];
  if (!report.success)
    return {
      success: false,
      value: null,
      errors: report.errors.map((error) => ({ ...error, path: `${id}.space ${error.path}` })),
      warnings,
    };
  if (frame.rotation.x !== 0 || frame.rotation.z !== 0)
    return {
      ...refuseArchetypeOperation({
        kind: "site", archetype: id, axis: "space", path: `${id}.space`,
        value: frame.rotation, reason: `${id}.space: local support requires an upright frame`,
        fix: "Keep the support frame upright.",
      }),
      warnings,
    };

  /**
   * Project a footprint vertex into world XZ, whose ring Y carries no height.
   */
  function point(vertex: IAutoMovieVector3): IAutoMovieVector3 {
    const placed: IAutoMovieVector3 = AutoMovieArchetypeFrame.point(frame, {
      x: vertex.x,
      y: 0,
      z: vertex.z,
    });
    return { x: placed.x, y: 0, z: placed.z };
  }

  /**
   * Namespace every reference to a surface in the placed space.
   */
  function surfaceId(key: string): string {
    return `${id}/${local.id}/${key}`;
  }

  const surfaces: IAutoMovieSurface[] = [];
  const errors: IAutoMovieError[] = [];
  const admitted: Set<string> = new Set();
  for (const surface of local.surfaces) {
    const placedHeight = surface.height === undefined
      ? undefined
      : placeHeight(surface.height, frame, surfaceId(surface.id));
    warnings.push(...(placedHeight?.warnings ?? []));
    if (placedHeight?.success === false) {
      errors.push(...placedHeight.errors);
      continue;
    }
    admitted.add(surface.id);
    surfaces.push({
      ...surface,
      id: surfaceId(surface.id),
      polygon: surface.polygon.map(point),
      ...(surface.holes === undefined ? {} : { holes: surface.holes.map((ring) => ring.map(point)) }),
      ...(surface.anchor === undefined ? {} : { anchor: AutoMovieArchetypeFrame.point(frame, surface.anchor) }),
      ...(surface.rampTo === undefined || surface.rampTo === null ? {} : {
        rampTo: AutoMovieArchetypeFrame.point(frame, surface.rampTo),
      }),
      ...(placedHeight === undefined ? {} : { height: placedHeight.value }),
    });
  }
  const value: IAutoMovieSpace = {
    id: `${id}/${local.id}`,
    surfaces,
    walkable: local.walkable.filter((key) => admitted.has(key)).map(surfaceId),
  };
  return errors.length === 0
    ? { success: true, value, warnings }
    : { success: false, value: surfaces.length === 0 ? null : value, errors, warnings };
}
