import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeHolster } from "../../weapons/AutoMovieArchetypeHolster";
import { AutoMovieArchetypeStageBladeCarrier } from "../../weapons/AutoMovieArchetypeStageBladeCarrier";
import { AutoMovieArchetypeStageHolster } from "../../weapons/AutoMovieArchetypeStageHolster";
import { AutoMovieArchetypeStagePouch } from "../../weapons/AutoMovieArchetypeStagePouch";
import { AutoMovieArchetypeStageQuiver } from "../../weapons/AutoMovieArchetypeStageQuiver";
import type { IArchetypeDispatch } from "./IArchetypeDispatch";
import { refuseArchetypeVariant } from "./refuseArchetypeVariant";

/**
 * A container worn on the body that a weapon or its ammunition is drawn from
 * and returned to: a belt holster for a handgun, a sword's scabbard, a knife's
 * or a dagger's sheath, an archer's quiver, or a soldier's cartridge box.
 */
export function createHolsterArchetype(
  params: AutoMovieArchetypeHolster.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeHolster.Affordance,
  AutoMovieArchetypeHolster.Dimension
> {
  const kind: AutoMovieArchetypeHolster.Kind = params.kind ?? "holster";
  // Each variant admits the saved parameters with its own draw, so the table
  // holds its producers as dispatch methods.
  const variants: Readonly<
    Record<
      AutoMovieArchetypeHolster.Kind,
      IArchetypeDispatch<
        Omit<AutoMovieArchetypeHolster.IParams, "kind">,
        AutoMovieArchetype.IConstruction<
          AutoMovieArchetypeHolster.Affordance,
          AutoMovieArchetypeHolster.Dimension
        >
      >
    >
  > = {
    holster: { build: AutoMovieArchetypeStageHolster.create },
    scabbard: { build: AutoMovieArchetypeStageBladeCarrier.create },
    sheath: { build: AutoMovieArchetypeStageBladeCarrier.create },
    quiver: { build: AutoMovieArchetypeStageQuiver.create },
    pouch: { build: AutoMovieArchetypeStagePouch.create },
  };
  if (!Object.hasOwn(variants, kind))
    return refuseArchetypeVariant("holster", "kind", kind, variants);
  return variants[kind].build(params, seed);
}
