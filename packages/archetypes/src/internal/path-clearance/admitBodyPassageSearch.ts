import { AutoMovieEngineMath } from "@automovie/engine";
import type { IAutoMovieArchetypeError, IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypePassage } from "../../core/AutoMovieArchetypePassage";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import type { IPassageSearchHull } from "./IPassageSearchHull";

/**
 * Admit one body's name, margin and footprint, and hull its outline.
 */
export function admitBodyPassageSearch(
  archetype: string,
  axis: string,
  body: AutoMovieArchetypePassage.IObstacle,
  names: Set<string>,
): AutoMovieArchetype.IAdmission<IPassageSearchHull> {
  const errors: IAutoMovieArchetypeError[] = [];
  function refuse(field: string, value: unknown, reason: string): void {
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype,
      axis: `${axis}.${field}`,
      value,
      reason,
      fix: "give each body a unique name, a margin and radius of at least 0 and at least one outline point",
    }));
  }
  if (body.id.length === 0 || names.has(body.id))
    refuse("id", body.id, `the name "${body.id}" is empty or already taken`);
  names.add(body.id);
  if (body.margin < 0) refuse("margin", body.margin, "a margin is at least 0");
  if (body.footprint.radius < 0)
    refuse(
      "footprint.radius",
      body.footprint.radius,
      "a radius is at least 0",
    );
  if (body.footprint.outline.length === 0)
    refuse(
      "footprint.outline",
      body.footprint.outline,
      "an outline has at least one point",
    );
  if (errors.length !== 0) return refusedArchetypeConstruction(errors);
  return {
    success: true,
    value: {
      points: AutoMovieEngineMath.prepareConvexHull2D()(
        body.footprint.outline.map(
          (point: IAutoMovieVector3): IAutoMovieVector3 => ({
            x: point.x,
            y: 0,
            z: point.z,
          }),
        ),
      ),
      radius: body.footprint.radius,
      margin: body.margin,
    },
  };
}
