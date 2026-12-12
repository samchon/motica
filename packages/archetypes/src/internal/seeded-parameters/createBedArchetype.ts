import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeBed } from "../../furniture/AutoMovieArchetypeBed";
import { createBunkBedArchetype } from "../bed-geometry/createBunkBedArchetype";
import { createCribArchetype } from "../bed-geometry/createCribArchetype";
import { createGurneyArchetype } from "../bed-geometry/createGurneyArchetype";
import { createHospitalBedArchetype } from "../bed-geometry/createHospitalBedArchetype";
import { createMattressArchetype } from "../bed-geometry/createMattressArchetype";
import { createPlatformBedArchetype } from "../bed-geometry/createPlatformBedArchetype";
import type { IArchetypeDispatch } from "./IArchetypeDispatch";
import { refuseArchetypeVariant } from "./refuseArchetypeVariant";

/** Replay a stored platform bed, loose mattress, care bed, crib or bunk. */
export function createBedArchetype(
  params: AutoMovieArchetypeBed.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeBed.Affordance,
  AutoMovieArchetypeBed.Dimension
> {
  const kind: AutoMovieArchetypeBed.Kind = params.kind;

  // Saved inputs are a wider record. The selected producer checks them with its own draw.
  // Each variant admits the saved parameters with its own draw, so the table
  // holds its producers as dispatch methods.
  const variants: Readonly<
    Record<
      AutoMovieArchetypeBed.Kind,
      IArchetypeDispatch<
        Omit<AutoMovieArchetypeBed.IParams, "kind">,
        AutoMovieArchetype.IConstruction<
          AutoMovieArchetypeBed.Affordance,
          AutoMovieArchetypeBed.Dimension
        >
      >
    >
  > = {
    single: { build: createPlatformBedArchetype },
    double: { build: createPlatformBedArchetype },
    mattress: { build: createMattressArchetype },
    hospital: { build: createHospitalBedArchetype },
    gurney: { build: createGurneyArchetype },
    crib: { build: createCribArchetype },
    bunk: { build: createBunkBedArchetype },
  };
  if (!Object.hasOwn(variants, kind))
    return refuseArchetypeVariant("bed", "kind", kind, variants);
  return variants[kind].build(params, seed);
}
