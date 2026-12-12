import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeStorage } from "../../furniture/AutoMovieArchetypeStorage";
import { createBookcaseArchetype } from "../storage-mechanisms/createBookcaseArchetype";
import { createDrawerUnitArchetype } from "../storage-mechanisms/createDrawerUnitArchetype";
import { createHingedCabinetArchetype } from "../storage-mechanisms/createHingedCabinetArchetype";
import type { IArchetypeDispatch } from "./IArchetypeDispatch";
import { refuseArchetypeVariant } from "./refuseArchetypeVariant";

/** Replay a saved wardrobe, chest, filing cabinet, locker or bookcase. */
export function createStorageArchetype(
  params: AutoMovieArchetypeStorage.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStorage.Affordance,
  AutoMovieArchetypeStorage.Dimension
> {
  const kind: AutoMovieArchetypeStorage.Kind = params.kind;

  // Saved inputs are a wider record. The selected producer checks them with its own draw.
  // Each variant admits the saved parameters with its own draw, so the table
  // holds its producers as dispatch methods.
  const variants: Readonly<
    Record<
      AutoMovieArchetypeStorage.Kind,
      IArchetypeDispatch<
        Omit<AutoMovieArchetypeStorage.IParams, "kind">,
        AutoMovieArchetype.IConstruction<
          AutoMovieArchetypeStorage.Affordance,
          AutoMovieArchetypeStorage.Dimension
        >
      >
    >
  > = {
    wardrobe: { build: createHingedCabinetArchetype },
    chest: { build: createDrawerUnitArchetype },
    filingCabinet: { build: createDrawerUnitArchetype },
    locker: { build: createHingedCabinetArchetype },
    bookcase: { build: createBookcaseArchetype },
  };
  if (!Object.hasOwn(variants, kind))
    return refuseArchetypeVariant("storage", "kind", kind, variants);
  return variants[kind].build(params, seed);
}
