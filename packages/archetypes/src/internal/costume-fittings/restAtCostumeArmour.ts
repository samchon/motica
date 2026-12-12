import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IAssembleCostumeArmourWearer } from "./IAssembleCostumeArmourWearer";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { missingCostumeArmour } from "./missingCostumeArmour";

/**
 * A joint's rest position, or the refusal naming the missing joint.
 */
export function restAtCostumeArmour(
  body: IAssembleCostumeArmourWearer,
  bone: AutoMovieHumanoidBone,
): AutoMovieArchetype.IAdmission<IAutoMovieVector3> {
  const at: IAutoMovieVector3 | undefined =
    body.rest[AutoMovieEngineBoneIndex[bone]];
  return at === undefined
    ? { success: false, value: null, errors: [missingCostumeArmour(bone)] }
    : { success: true, value: at };
}
