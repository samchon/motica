import type {
  IAutoMovieBuiltEnvironment,
  IAutoMovieBuiltPlacementBounds,
  IAutoMovieBuiltPlacementSupportLocator,
  IAutoMovieBuiltSurface,
  IAutoMovieConstraintError,
  IAutoMovieFootprint,
  IAutoMovieResult,
  IAutoMovieSubjectBox,
} from "@automovie/interface";

import { AutoMovieEngineSpace } from "../../space/AutoMovieEngineSpace";
import {
  environmentElementPartBounds,
} from "../built-placement/environmentElementPartBounds";
import { resolvePlacementBody } from "../built-placement/resolvePlacementBody";
import type { IResolvedSupport } from "./IResolvedSupport";
import { bearingSolid } from "./bearingSolid";

/*
 * The face a support bears on, or null when it does not resolve.
 *
 * A support's union box puts the bearing face at the highest point of the whole
 * body, which for a shelf is the back panel rather than the board an object
 * rests on, so a correctly seated object would read as floating by the height
 * of a part it is nowhere near. The face is therefore the top of the part
 * bearingSolid picks.
 */
export function resolveSupport(
  environment: IAutoMovieBuiltEnvironment,
  locator: IAutoMovieBuiltPlacementSupportLocator,
  subject: IAutoMovieBuiltPlacementBounds | null,
): IAutoMovieResult<IResolvedSupport | null, IAutoMovieConstraintError, null> {
  if (locator.kind === "surface") {
    const entry: IAutoMovieBuiltSurface | undefined = environment.surfaces.find(
      (candidate: IAutoMovieBuiltSurface): boolean =>
        candidate.surface.id === locator.id,
    );
    if (entry === undefined) return { success: true, value: null };
    const polygon: IAutoMovieFootprint = AutoMovieEngineSpace.surfaceFootprint(
      entry.surface,
    );
    if (AutoMovieEngineSpace.footprintConvexPieces(polygon).length === 0)
      return { success: true, value: null };
    return {
      success: true,
      value: {
        face: { polygon, height: entry.surface },
        basis: "surface-height-rule",
      },
    };
  }
  const result = resolvePlacementBody({
    environment,
    target: locator,
    parts: (elementId: string): IAutoMovieSubjectBox[] | null =>
      environmentElementPartBounds(environment, elementId),
  });
  if (!result.success) return result;
  const body = result.value;
  if (body === null) return { ...result, value: null };
  const { min, max }: IAutoMovieSubjectBox = bearingSolid(body, subject);
  return {
    ...result,
    value: {
      face: {
      polygon: {
        outer: AutoMovieEngineSpace.footprintRing([
          { x: min.x, y: max.y, z: min.z },
          { x: max.x, y: max.y, z: min.z },
          { x: max.x, y: max.y, z: max.z },
          { x: min.x, y: max.y, z: max.z },
        ]),
        holes: [],
      },
      height: { height: { kind: "constant", value: max.y } },
      },
      basis: body.bounds.basis,
    },
  };
}
