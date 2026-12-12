import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeStorage } from "../../furniture/AutoMovieArchetypeStorage";
import type { StorageMechanismsHingedContact } from "./StorageMechanismsHingedContact";
import type { StorageMechanismsHingedKind } from "./StorageMechanismsHingedKind";
import { drawStorageMechanisms } from "./drawStorageMechanisms";
import { lockerStorageConstruction } from "./lockerStorageConstruction";
import { wardrobeStorageConstruction } from "./wardrobeStorageConstruction";

/**
 * Build a hinged wardrobe or locker with the matching supported travel.
 */
export function hingedStorageMechanisms(
  kind: StorageMechanismsHingedKind,
  params: Omit<AutoMovieArchetypeStorage.IParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IConstruction<StorageMechanismsHingedContact, AutoMovieArchetypeStorage.Dimension> {
  const admitted = drawStorageMechanisms<StorageMechanismsHingedContact>(kind, params, seed);
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  if (kind === "wardrobe") wardrobeStorageConstruction(builder, d);
  else lockerStorageConstruction(builder, d);
  return { success: true, value: builder.build(d.mass!, kind === "locker" ? { rests: "steel" } : {}) };
}
