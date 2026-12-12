import type { AutoMovieArchetypeAppliance } from "../../architecture/AutoMovieArchetypeAppliance";
import type { AutoMovieArchetypeWashingMachine } from "../../architecture/AutoMovieArchetypeWashingMachine";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { fixtureDrawAppliance } from "../mounted-fixtures/fixtureDrawAppliance";
import { installedFixtureDraw } from "../mounted-fixtures/installedFixtureDraw";
import { APPLIANCE_BANDS } from "./APPLIANCE_BANDS";
import { washingMachineApplianceConstruction } from "./washingMachineApplianceConstruction";

/**
 * A front-loading washing machine with a hinged round door, a physically hollow
 * drum and a worktop.
 */
export function createWashingMachineArchetype(
  params: AutoMovieArchetypeWashingMachine.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeWashingMachine.Affordance,
  AutoMovieArchetypeWashingMachine.Dimension
> {
  return installedFixtureDraw<
    AutoMovieArchetypeWashingMachine.Affordance,
    AutoMovieArchetypeAppliance.Dimension
  >(
    "appliance",
    "washing machine",
    fixtureDrawAppliance,
    APPLIANCE_BANDS.washingMachine,
    APPLIANCE_BANDS,
    params,
    seed,
    washingMachineApplianceConstruction,
  );
}
