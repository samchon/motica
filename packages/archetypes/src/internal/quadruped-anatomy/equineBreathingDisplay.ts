import type { IAutoMovieModelPart } from "@automovie/interface";

import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { EQUINE_BREATHING_NOSTRILS } from "./EQUINE_BREATHING_NOSTRILS";
import { EQUINE_BREATHING_RIBCAGE } from "./EQUINE_BREATHING_RIBCAGE";

/** Read the equid's drawing bindings, including those laid before publication. */
export function equineBreathingDisplay(
  animal: Pick<AutoMovieArchetype, "parts"> &
    Partial<Pick<AutoMovieArchetype, "convexCells" | "record">>,
): AutoMovieArchetypeQuadruped.IBreathingDisplay | undefined {
  if (animal.record?.kind !== "quadruped") return undefined;
  if (animal.record.breathing !== undefined) return animal.record.breathing;

  // Earlier producers bound the coat to a visual duplicate of the trunk.
  const trunk = animal.convexCells?.get("trunk");
  if (trunk === undefined || animal.convexCells?.has(EQUINE_BREATHING_RIBCAGE))
    return undefined;
  const joint: IAutoMovieModelPart | undefined = animal.parts.find(
    (part: IAutoMovieModelPart): boolean => part.id === EQUINE_BREATHING_RIBCAGE,
  );
  if (
    joint?.geometry.type !== "mesh" ||
    joint.geometry.mesh !== trunk.geometry.mesh ||
    !animal.parts.some(
      (part: IAutoMovieModelPart): boolean =>
        part.geometry.type === "mesh" &&
        part.geometry.mesh.partSkin?.joints.includes(joint.id) === true,
    )
  )
    return undefined;
  return { ribcage: joint.id, nostrils: EQUINE_BREATHING_NOSTRILS };
}
