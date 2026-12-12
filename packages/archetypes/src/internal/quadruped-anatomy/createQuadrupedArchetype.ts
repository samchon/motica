import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { createHorseArchetype } from "../equine-animation-data/createHorseArchetype";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { QUADRUPED_KINDS } from "./QUADRUPED_KINDS";
import { createCamel } from "./createCamel";
import { createCatArchetype } from "./createCatArchetype";
import { createDeerArchetype } from "./createDeerArchetype";
import { createDogArchetype } from "./createDogArchetype";
import { createDonkeyArchetype } from "./createDonkeyArchetype";
import { createMuleArchetype } from "./createMuleArchetype";
import { createOxArchetype } from "./createOxArchetype";
import { createPonyArchetype } from "./createPonyArchetype";

/**
 * A four-legged animal of a kind, with its kind's tack: every kind shares one
 * body of the horse's bone vocabulary (`AutoMovieArchetypeQuadrupedBody`) and
 * one ride (`AutoMovieArchetypeQuadruped.ride`), and differs from the others
 * only by its species' data, its proportions, its gaits and its tack.
 */
export function createQuadrupedArchetype(
  params: AutoMovieArchetypeQuadruped.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeQuadruped.Affordance,
  AutoMovieArchetypeQuadruped.Dimension
> {
  const kind: AutoMovieArchetypeQuadruped.Kind = params.kind;
  switch (params.kind) {
    case "horse":
      return createHorseArchetype(params, seed);
    case "pony":
      return createPonyArchetype(params, seed);
    case "donkey":
      return createDonkeyArchetype(params, seed);
    case "mule":
      return createMuleArchetype(params, seed);
    case "dog":
      return createDogArchetype(params, seed);
    case "cat":
      return createCatArchetype(params, seed);
    case "ox":
      return createOxArchetype(params, seed);
    case "camel":
      return createCamel(params, seed);
    case "deer":
      return createDeerArchetype(params, seed);
  }
  return refusedArchetypeConstruction([createArchetypeError({
    kind: "parameter",
    archetype: "quadruped",
    axis: "kind",
    value: kind,
    feasible: { kind: "alternatives", values: QUADRUPED_KINDS },
    reason: "no quadruped producer has the requested species",
    fix: "select a documented quadruped kind",
  })]);
}
