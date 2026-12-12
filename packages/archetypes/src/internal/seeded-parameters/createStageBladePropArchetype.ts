import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeStageBladeProp } from "../../props/AutoMovieArchetypeStageBladeProp";
import { AutoMovieArchetypeStageFencingProp } from "../../props/AutoMovieArchetypeStageFencingProp";
import { AutoMovieArchetypeStagePracticeSwordProp } from "../../props/AutoMovieArchetypeStagePracticeSwordProp";
import { AutoMovieArchetypeStageTwoHandedSwordProp } from "../../props/AutoMovieArchetypeStageTwoHandedSwordProp";
import type { IArchetypeDispatch } from "./IArchetypeDispatch";
import { refuseArchetypeVariant } from "./refuseArchetypeVariant";

/** A digital padded blade silhouette for sport or theatrical staging. */
export function createStageBladePropArchetype(
  params: AutoMovieArchetypeStageBladeProp.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStageBladeProp.Affordance,
  AutoMovieArchetypeStageBladeProp.Dimension
> {
  const kind: AutoMovieArchetypeStageBladeProp.Kind = params.kind;
  // Each variant admits the saved parameters with its own draw, so the table
  // holds its producers as dispatch methods.
  const variants: Readonly<
    Record<
      AutoMovieArchetypeStageBladeProp.Kind,
      IArchetypeDispatch<
        Omit<AutoMovieArchetypeStageBladeProp.IParams, "kind">,
        AutoMovieArchetype.IConstruction<
          AutoMovieArchetypeStageBladeProp.Affordance,
          AutoMovieArchetypeStageBladeProp.Dimension
        >
      >
    >
  > = {
    foil: { build: AutoMovieArchetypeStageFencingProp.create },
    epee: { build: AutoMovieArchetypeStageFencingProp.create },
    sabre: { build: AutoMovieArchetypeStageFencingProp.create },
    shinai: { build: AutoMovieArchetypeStagePracticeSwordProp.create },
    longsword: { build: AutoMovieArchetypeStageTwoHandedSwordProp.create },
  };
  if (!Object.hasOwn(variants, kind))
    return refuseArchetypeVariant("stageBladeProp", "kind", kind, variants);
  return variants[kind].build(params, seed);
}
