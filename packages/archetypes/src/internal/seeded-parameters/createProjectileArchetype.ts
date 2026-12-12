import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeProjectile } from "../../weapons/AutoMovieArchetypeProjectile";
import { AutoMovieArchetypeStageBallProp } from "../../weapons/AutoMovieArchetypeStageBallProp";
import { AutoMovieArchetypeStageCartridgeProp } from "../../weapons/AutoMovieArchetypeStageCartridgeProp";
import { AutoMovieArchetypeStageGrenadeProp } from "../../weapons/AutoMovieArchetypeStageGrenadeProp";
import { AutoMovieArchetypeStageStoneProp } from "../../weapons/AutoMovieArchetypeStageStoneProp";
import { createStageRoundPropArchetype } from "../stage-prop-geometry/createStageRoundPropArchetype";
import { createStageShaftTokenArchetype } from "../stage-prop-geometry/createStageShaftTokenArchetype";
import { refuseArchetypeVariant } from "./refuseArchetypeVariant";

/**
 * Something a weapon launches or a hand throws, or a soldier loads: a musket
 * ball, an arrow, a crossbow bolt, a field gun's round shot, a hand grenade, a
 * throwing stone or a musket's paper cartridge.
 */
export function createProjectileArchetype(
  params: AutoMovieArchetypeProjectile.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeProjectile.Affordance,
  AutoMovieArchetypeProjectile.Dimension
> {
  const kind: AutoMovieArchetypeProjectile.Kind = params.kind;
  // The saved input spans every variant, so each variant narrows its own kind
  // and model against the lists it makes before it draws.
  const variants: Readonly<
    Record<
      AutoMovieArchetypeProjectile.Kind,
      (
        params: AutoMovieArchetypeProjectile.IParams,
        seed?: number,
      ) => AutoMovieArchetype.IConstruction<
        AutoMovieArchetypeProjectile.Affordance,
        AutoMovieArchetypeProjectile.Dimension
      >
    >
  > = {
    ball: (p, s) => AutoMovieArchetypeStageBallProp.create(p, s),
    arrow: (p, s) =>
      createStageShaftTokenArchetype({ ...p, kind: "arrow" }, s),
    bolt: (p, s) =>
      createStageShaftTokenArchetype({ ...p, kind: "bolt" }, s),
    roundShot: createStageRoundPropArchetype,
    grenade: (p, s) => AutoMovieArchetypeStageGrenadeProp.create(p, s),
    cartridge: (p, s) => AutoMovieArchetypeStageCartridgeProp.create(p, s),
    stone: (p, s) => AutoMovieArchetypeStageStoneProp.create(p, s),
  };
  if (!Object.hasOwn(variants, kind))
    return refuseArchetypeVariant("projectile", "kind", kind, variants);
  return variants[kind](params, seed);
}
