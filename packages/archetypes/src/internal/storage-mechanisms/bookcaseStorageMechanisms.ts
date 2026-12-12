import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeStorage } from "../../furniture/AutoMovieArchetypeStorage";
import type { StorageMechanismsBookcaseContact } from "./StorageMechanismsBookcaseContact";
import { bookcaseStorageConstruction } from "./bookcaseStorageConstruction";
import { drawStorageMechanisms } from "./drawStorageMechanisms";

/**
 * Build a bookcase with open, visible shelf supports.
 */
export function bookcaseStorageMechanisms(
  params: Omit<AutoMovieArchetypeStorage.IParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IConstruction<StorageMechanismsBookcaseContact, AutoMovieArchetypeStorage.Dimension> {
  const admitted = drawStorageMechanisms<StorageMechanismsBookcaseContact>(
    "bookcase",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  bookcaseStorageConstruction(builder, d);
  return { success: true, value: builder.build(d.mass!) };
}
