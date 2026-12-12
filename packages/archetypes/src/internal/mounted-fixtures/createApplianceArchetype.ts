import type { AutoMovieArchetypeAppliance } from "../../architecture/AutoMovieArchetypeAppliance";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { APPLIANCE_PRODUCERS } from "./APPLIANCE_PRODUCERS";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/** Read a saved appliance recipe and call the corresponding fixed producer. */
export function createApplianceArchetype(
  params: AutoMovieArchetypeAppliance.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeAppliance.Affordance,
  AutoMovieArchetypeAppliance.Dimension
> {
  const kind: AutoMovieArchetypeAppliance.Kind = params.kind;
  if (!Object.hasOwn(APPLIANCE_PRODUCERS, kind))
    return refuseArchetypeVariant("appliance", "kind", kind, APPLIANCE_PRODUCERS);
  return APPLIANCE_PRODUCERS[kind](params, seed);
}
