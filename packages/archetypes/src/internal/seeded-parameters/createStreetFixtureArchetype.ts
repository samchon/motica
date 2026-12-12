import type { AutoMovieArchetypeStreetFixture } from "../../architecture/AutoMovieArchetypeStreetFixture";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { createTrafficConeArchetype } from "../street-fixtures/createTrafficConeArchetype";
import { createBollardArchetype } from "../street-fixtures/createBollardArchetype";
import { createFireHydrantArchetype } from "../street-fixtures/createFireHydrantArchetype";
import { createLampPostArchetype } from "../street-fixtures/createLampPostArchetype";
import { createSignPostArchetype } from "../street-fixtures/createSignPostArchetype";
import { refuseArchetypeVariant } from "./refuseArchetypeVariant";

/** Read a saved streetFixture recipe and call the corresponding fixed producer. */
export function createStreetFixtureArchetype(
  params: AutoMovieArchetypeStreetFixture.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStreetFixture.Affordance,
  AutoMovieArchetypeStreetFixture.Dimension
> {
  const kind: AutoMovieArchetypeStreetFixture.Kind = params.kind;
  if (!Object.hasOwn(PRODUCERS, kind))
    return refuseArchetypeVariant("streetFixture", "kind", kind, PRODUCERS);
  return PRODUCERS[kind](params, seed);
}

const PRODUCERS: Readonly<Record<
  AutoMovieArchetypeStreetFixture.Kind,
  (
    params: AutoMovieArchetypeStreetFixture.IParams,
    seed?: number,
  ) => AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStreetFixture.Affordance,
    AutoMovieArchetypeStreetFixture.Dimension
  >
>> = {
  trafficCone: createTrafficConeArchetype,
  bollard: createBollardArchetype,
  hydrant: ({ model: _model, ...params }, seed) =>
    createFireHydrantArchetype(params, seed),
  lampPost: ({ model: _model, ...params }, seed) =>
    createLampPostArchetype(params, seed),
  signPost: createSignPostArchetype,
};
