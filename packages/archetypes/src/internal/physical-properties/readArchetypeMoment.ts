import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeMass } from "../../core/AutoMovieArchetypeMass";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { aboutMassArchetype } from "./aboutMassArchetype";
import { visualOnlyMassArchetype } from "./visualOnlyMassArchetype";

/** Measure inertia through the given axis for a model with physical mass. */
export function readArchetypeMoment(
  model: { readonly archetype: string },
  properties: AutoMovieArchetypeMass.IProperties | null,
  through: IAutoMovieVector3,
  direction: IAutoMovieVector3,
): AutoMovieArchetype.IAdmission<number> {
  if (properties === null) return refusedArchetypeConstruction([visualOnlyMassArchetype(model.archetype)]);
  if (![through.x, through.y, through.z].every(Number.isFinite))
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype: model.archetype,
      axis: "through",
      value: through,
      reason: "a moment needs a finite model-space point",
      fix: "give the line a finite point in the model",
    });
  if (![direction.x, direction.y, direction.z].every(Number.isFinite) ||
      Math.max(Math.abs(direction.x), Math.abs(direction.y), Math.abs(direction.z)) === 0)
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype: model.archetype,
      axis: "direction",
      value: direction,
      reason: "a moment needs a finite nonzero line direction",
      fix: "give a finite direction along the line",
    });
  return { success: true, value: aboutMassArchetype(properties, through, direction) };
}
