import type { AutoMovieArchetypeAppliance } from "../../architecture/AutoMovieArchetypeAppliance";
import type { AutoMovieArchetypeRefrigerator } from "../../architecture/AutoMovieArchetypeRefrigerator";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { fixtureDrawAppliance } from "../mounted-fixtures/fixtureDrawAppliance";
import { installedFixtureDraw } from "../mounted-fixtures/installedFixtureDraw";
import { APPLIANCE_BANDS } from "./APPLIANCE_BANDS";
import { refrigeratorApplianceConstruction } from "./refrigeratorApplianceConstruction";

/**
 * A wall-backed fridge-freezer with right-hinged doors, attached handles and
 * four shelf landing surfaces.
 */
export function createRefrigeratorArchetype(
  params: AutoMovieArchetypeRefrigerator.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeRefrigerator.Affordance,
  AutoMovieArchetypeRefrigerator.Dimension
> {
  return installedFixtureDraw<
    AutoMovieArchetypeRefrigerator.Affordance,
    AutoMovieArchetypeAppliance.Dimension
  >(
    "appliance",
    "fridge-freezer",
    fixtureDrawAppliance,
    APPLIANCE_BANDS.refrigerator,
    APPLIANCE_BANDS,
    params,
    seed,
    refrigeratorApplianceConstruction,
  );
}
