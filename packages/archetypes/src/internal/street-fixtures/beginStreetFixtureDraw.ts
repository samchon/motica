import type {
  AutoMovieAcousticMaterial,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";

import type { AutoMovieArchetypeStreetFixture } from "../../architecture/AutoMovieArchetypeStreetFixture";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { AutoMovieArchetypeMaterial } from "../../core/AutoMovieArchetypeMaterial";
import { fixtureDrawStreetFixture } from "../mounted-fixtures/fixtureDrawStreetFixture";
import type { IStreetFixtureDrawFixture } from "./IStreetFixtureDrawFixture";
import { STREET_FIXTURE_BANDS } from "./STREET_FIXTURE_BANDS";
import { STREET_FIXTURE_MODELS } from "./STREET_FIXTURE_MODELS";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Pick a whole recorded model id where available and draw the fixture's other
 * measurements.
 *
 * @param kind The fixture's fixed profile.
 * @param name The readable display name.
 * @param material Its physical material.
 * @param params The scene identifier, dimension overrides and optional model.
 * @param seed The seed for unresolved choices.
 * @param acoustic Its acoustic class, which a composite declares.
 * @returns The dimensions and a builder for the selected fixture.
 * @throws {IAutoMovieArchetypeError} For a supplied model or dimension the
 *   fixed fixture cannot admit.
 */
export function beginStreetFixtureDraw<Id extends string>(
  kind: AutoMovieArchetypeStreetFixture.Kind,
  name: string,
  material: AutoMovieArchetypeMaterial.Kind,
  params: Omit<AutoMovieArchetypeStreetFixture.IParams, "kind">,
  seed?: number,
  acoustic?: AutoMovieAcousticMaterial,
): AutoMovieArchetype.IAdmission<IStreetFixtureDrawFixture<Id>> {
  if (!Object.hasOwn(STREET_FIXTURE_BANDS, kind))
    return refuseArchetypeVariant("streetFixture", "kind", kind, STREET_FIXTURE_BANDS);
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeStreetFixture.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "streetFixture",
      fixtureDrawStreetFixture,
      seed,
      params,
      errors,
    );
  const model: AutoMovieArchetypeDrawSession.IModel<
    AutoMovieArchetypeStreetFixture.Model,
    AutoMovieArchetypeStreetFixture.Dimension
  > = draw.model("model", params.model, STREET_FIXTURE_MODELS[kind]);
  const d: Partial<
    Record<AutoMovieArchetypeStreetFixture.Dimension, number>
  > = {
    ...draw.dimensions(STREET_FIXTURE_BANDS[kind], STREET_FIXTURE_BANDS),
    ...model.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    Id,
    AutoMovieArchetypeStreetFixture.Dimension
  > = new AutoMovieArchetypeBuilder({
    material,
    acoustic,
    id: params.id,
    name: model.name === undefined ? name : `${name} ${model.name}`,
    draw,
  });
  return { success: true, value: { builder, d } };
}
