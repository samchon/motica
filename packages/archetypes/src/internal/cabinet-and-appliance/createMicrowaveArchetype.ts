import type { AutoMovieArchetypeAppliance } from "../../architecture/AutoMovieArchetypeAppliance";
import type { AutoMovieArchetypeMicrowave } from "../../architecture/AutoMovieArchetypeMicrowave";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { fixtureDrawAppliance } from "../mounted-fixtures/fixtureDrawAppliance";
import { installedFixtureDraw } from "../mounted-fixtures/installedFixtureDraw";
import { APPLIANCE_BANDS } from "./APPLIANCE_BANDS";
import { microwaveApplianceConstruction } from "./microwaveApplianceConstruction";

/**
 * A countertop microwave with a cavity floor, a top support and a left-hinged
 * door.
 */
export function createMicrowaveArchetype(
  params: AutoMovieArchetypeMicrowave.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeMicrowave.Affordance,
  AutoMovieArchetypeMicrowave.Dimension
> {
  return installedFixtureDraw<
    AutoMovieArchetypeMicrowave.Affordance,
    AutoMovieArchetypeAppliance.Dimension
  >(
    "appliance",
    "microwave",
    fixtureDrawAppliance,
    APPLIANCE_BANDS.microwave,
    APPLIANCE_BANDS,
    params,
    seed,
    microwaveApplianceConstruction,
  );
}
