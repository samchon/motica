import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";

import type { AutoMovieArchetypeArmour } from "../../weapons/AutoMovieArchetypeArmour";
import { buildCostumeConstruction } from "../costume-fittings/buildCostumeConstruction";
import { helmetArmourCells } from "../costume-fittings/helmetArmourCells";
import { limbArmourCells } from "../costume-fittings/limbArmourCells";
import { torsoArmourCells } from "../costume-fittings/torsoArmourCells";

/** Admit the selected catalogue and fit before constructing its shell. */
export function createArmourArchetype(
  params: AutoMovieArchetypeArmour.IParams,
  seed?: number,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeArmour.IAssemblyModel> {
  const variants: Readonly<
    Record<
      AutoMovieArchetypeArmour.Kind,
      Parameters<typeof buildCostumeConstruction>[3]
    >
  > = {
    openHelmet: helmetArmourCells,
    closedHelmet: helmetArmourCells,
    brimmedHelmet: helmetArmourCells,
    cuirass: torsoArmourCells,
    mail: torsoArmourCells,
    gauntlet: limbArmourCells,
    vambrace: limbArmourCells,
    greave: limbArmourCells,
  };
  return buildCostumeConstruction(params.kind, params, seed, variants[params.kind]);
}
