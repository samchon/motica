import { AutoMovieArchetypeArmour } from "../../../weapons/AutoMovieArchetypeArmour";
import { requireArchetypeFixture } from "../../seeded-parameters/requireArchetypeFixture";

/** Build an admitted armour fixture for a downstream geometry assertion. */
export function requireTestArmour(
  params: AutoMovieArchetypeArmour.IParams,
): AutoMovieArchetypeArmour.IAssemblyModel {
  return requireArchetypeFixture(AutoMovieArchetypeArmour.create(params));
}
