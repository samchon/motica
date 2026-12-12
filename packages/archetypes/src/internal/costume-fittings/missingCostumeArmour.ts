import type {
  AutoMovieHumanoidBone,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import { refuseCostumeArmour } from "./refuseCostumeArmour";

/**
 * Refuse a body that lacks a joint the slot's segment reads.
 */
export function missingCostumeArmour(bone: AutoMovieHumanoidBone): IAutoMovieArchetypeError {
  return refuseCostumeArmour(
    "body",
    bone,
    "supply the wearer's canonical rigged body",
  );
}
