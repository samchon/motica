import type { AutoMovieArchetypeAppliance } from "../../architecture/AutoMovieArchetypeAppliance";
import type { AutoMovieArchetypeRange } from "../../architecture/AutoMovieArchetypeRange";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { fixtureDrawAppliance } from "../mounted-fixtures/fixtureDrawAppliance";
import { installedFixtureDraw } from "../mounted-fixtures/installedFixtureDraw";
import { APPLIANCE_BANDS } from "./APPLIANCE_BANDS";
import { cookerApplianceConstruction } from "./cookerApplianceConstruction";

/** A freestanding range with a cooktop and four pan landing surfaces. */
export function createRangeArchetype(
  params: AutoMovieArchetypeRange.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeRange.Affordance,
  AutoMovieArchetypeRange.Dimension
> {
  return installedFixtureDraw<
    AutoMovieArchetypeRange.Affordance,
    AutoMovieArchetypeAppliance.Dimension
  >(
    "appliance",
    "cooker",
    fixtureDrawAppliance,
    APPLIANCE_BANDS.cooker,
    APPLIANCE_BANDS,
    params,
    seed,
    cookerApplianceConstruction,
  );
}
