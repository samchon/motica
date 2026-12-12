import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBow } from "../../weapons/AutoMovieArchetypeBow";
import { AutoMovieArchetypeStageHandBowProp } from "../../weapons/AutoMovieArchetypeStageHandBowProp";
import { AutoMovieArchetypeStageStockBowProp } from "../../weapons/AutoMovieArchetypeStageStockBowProp";
import type { IArchetypeDispatch } from "./IArchetypeDispatch";
import { refuseArchetypeVariant } from "./refuseArchetypeVariant";

/**
 * A bow an archer braces, draws and looses: a longbow, an Olympic recurve or a
 * Korean horse bow.
 */
export function createBowArchetype(
  params: AutoMovieArchetypeBow.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeBow.Affordance,
  AutoMovieArchetypeBow.Dimension
> {
  const kind: AutoMovieArchetypeBow.Kind = params.kind;
  // Each variant admits the saved parameters with its own draw, so the table
  // holds its producers as dispatch methods.
  const variants: Readonly<
    Record<
      AutoMovieArchetypeBow.Kind,
      IArchetypeDispatch<
        Omit<AutoMovieArchetypeBow.IParams, "kind">,
        AutoMovieArchetype.IConstruction<
          AutoMovieArchetypeBow.Affordance,
          AutoMovieArchetypeBow.Dimension
        >
      >
    >
  > = {
    longbow: { build: AutoMovieArchetypeStageHandBowProp.create },
    recurve: { build: AutoMovieArchetypeStageHandBowProp.create },
    horseBow: { build: AutoMovieArchetypeStageHandBowProp.create },
    crossbow: { build: AutoMovieArchetypeStageStockBowProp.create },
  };
  if (!Object.hasOwn(variants, kind))
    return refuseArchetypeVariant("bow", "kind", kind, variants);
  return variants[kind].build(params, seed);
}
