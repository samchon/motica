import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeStageHammerProp } from "../../props/AutoMovieArchetypeStageHammerProp";
import { AutoMovieArchetypeStageLinkedProp } from "../../props/AutoMovieArchetypeStageLinkedProp";
import { AutoMovieArchetypeStageMaceProp } from "../../props/AutoMovieArchetypeStageMaceProp";
import { AutoMovieArchetypeStagePoleBladeProp } from "../../props/AutoMovieArchetypeStagePoleBladeProp";
import { AutoMovieArchetypeStageShaftProp } from "../../props/AutoMovieArchetypeStageShaftProp";
import { AutoMovieArchetypeStageWeaponProp } from "../../props/AutoMovieArchetypeStageWeaponProp";
import type { IArchetypeDispatch } from "./IArchetypeDispatch";
import { refuseArchetypeVariant } from "./refuseArchetypeVariant";

/** A digital stage prop with a padded silhouette. */
export function createStageWeaponPropArchetype(
  params: AutoMovieArchetypeStageWeaponProp.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStageWeaponProp.Affordance,
  AutoMovieArchetypeStageWeaponProp.Dimension
> {
  const kind: AutoMovieArchetypeStageWeaponProp.Kind = params.kind;
  // Each variant admits the saved parameters with its own draw, so the table
  // holds its producers as dispatch methods.
  const variants: Readonly<
    Record<
      AutoMovieArchetypeStageWeaponProp.Kind,
      IArchetypeDispatch<
        Omit<AutoMovieArchetypeStageWeaponProp.IParams, "kind">,
        AutoMovieArchetype.IConstruction<
          AutoMovieArchetypeStageWeaponProp.Affordance,
          AutoMovieArchetypeStageWeaponProp.Dimension
        >
      >
    >
  > = {
    mace: { build: AutoMovieArchetypeStageMaceProp.create },
    pike: { build: AutoMovieArchetypeStageShaftProp.create },
    shuo: { build: AutoMovieArchetypeStageShaftProp.create },
    halberd: { build: AutoMovieArchetypeStageShaftProp.create },
    longBlade: { build: AutoMovieArchetypeStagePoleBladeProp.create },
    crescentBlade: { build: AutoMovieArchetypeStagePoleBladeProp.create },
    sideBlade: { build: AutoMovieArchetypeStagePoleBladeProp.create },
    serpentBlade: { build: AutoMovieArchetypeStagePoleBladeProp.create },
    offsetHammer: { build: AutoMovieArchetypeStageHammerProp.create },
    linked: { build: AutoMovieArchetypeStageLinkedProp.create },
  };
  if (!Object.hasOwn(variants, kind))
    return refuseArchetypeVariant("stageWeaponProp", "kind", kind, variants);
  return variants[kind].build(params, seed);
}
