import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { ArchetypeTowingSupport } from "./ArchetypeTowingSupport";
import type { IArchetypeTowingSingleAxleSupport } from "./IArchetypeTowingSingleAxleSupport";
import { refuseTowingArchetypeTowing } from "./refuseTowingArchetypeTowing";

/**
 * Return the single-axle support that authored ground requires, refusing any
 * other support.
 */
export function requireSingleAxleArchetypeTowing<Id extends string, D extends string>(
  trailer: Pick<AutoMovieArchetype<Id, D>, "archetype">,
  coupling: Id,
  support: ArchetypeTowingSupport<Id> | undefined,
): AutoMovieArchetype.IAdmission<IArchetypeTowingSingleAxleSupport> {
  if (support?.kind !== "singleAxle")
    return refuseTowingArchetypeTowing(
      trailer.archetype,
      coupling,
      "ground",
      "Authored ground under the axle needs declared single-axle support",
    );
  return { success: true, value: support };
}
