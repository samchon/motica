import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBaseballBat } from "../../sport/AutoMovieArchetypeBaseballBat";
import { AutoMovieArchetypeBow } from "../../weapons/AutoMovieArchetypeBow";
import { AutoMovieArchetypeCannon } from "../../weapons/AutoMovieArchetypeCannon";
import { AutoMovieArchetypeClub } from "../../weapons/AutoMovieArchetypeClub";
import { AutoMovieArchetypeHandgun } from "../../weapons/AutoMovieArchetypeHandgun";
import { AutoMovieArchetypeHolster } from "../../weapons/AutoMovieArchetypeHolster";
import { AutoMovieArchetypeLongGun } from "../../weapons/AutoMovieArchetypeLongGun";
import { AutoMovieArchetypeMagazine } from "../../weapons/AutoMovieArchetypeMagazine";
import { AutoMovieArchetypePell } from "../../weapons/AutoMovieArchetypePell";
import { AutoMovieArchetypePolearm } from "../../weapons/AutoMovieArchetypePolearm";
import { AutoMovieArchetypePracticeBaton } from "../../weapons/AutoMovieArchetypePracticeBaton";
import { AutoMovieArchetypeProjectile } from "../../weapons/AutoMovieArchetypeProjectile";
import { AutoMovieArchetypeShield } from "../../weapons/AutoMovieArchetypeShield";
import { AutoMovieArchetypeStageBallProp } from "../../weapons/AutoMovieArchetypeStageBallProp";
import { AutoMovieArchetypeStageBladeCarrier } from "../../weapons/AutoMovieArchetypeStageBladeCarrier";
import { AutoMovieArchetypeStageCartridgeProp } from "../../weapons/AutoMovieArchetypeStageCartridgeProp";
import { AutoMovieArchetypeStageGrenadeProp } from "../../weapons/AutoMovieArchetypeStageGrenadeProp";
import { AutoMovieArchetypeStageHandBowProp } from "../../weapons/AutoMovieArchetypeStageHandBowProp";
import { AutoMovieArchetypeStageHolster } from "../../weapons/AutoMovieArchetypeStageHolster";
import { AutoMovieArchetypeStagePouch } from "../../weapons/AutoMovieArchetypeStagePouch";
import { AutoMovieArchetypeStageQuiver } from "../../weapons/AutoMovieArchetypeStageQuiver";
import { AutoMovieArchetypeStageRoundProp } from "../../weapons/AutoMovieArchetypeStageRoundProp";
import { AutoMovieArchetypeStageShaftToken } from "../../weapons/AutoMovieArchetypeStageShaftToken";
import { AutoMovieArchetypeStageStockBowProp } from "../../weapons/AutoMovieArchetypeStageStockBowProp";
import { AutoMovieArchetypeStageStoneProp } from "../../weapons/AutoMovieArchetypeStageStoneProp";
import { AutoMovieArchetypeSword } from "../../weapons/AutoMovieArchetypeSword";
import type { ArchetypeCaptureSubjectFactory } from "./capture-subjects/ArchetypeCaptureSubjectFactory";
import type { IArchetypeCaptureSubject } from "./capture-subjects/IArchetypeCaptureSubject";
import { archetypeCaptureKinds } from "./capture-subjects/archetypeCaptureKinds";
import { createStillArchetypeCaptureSubject } from "./capture-subjects/createStillArchetypeCaptureSubject";
import { requireArchetypeFixture } from "../../internal/seeded-parameters/requireArchetypeFixture";

/**
 * The capture catalog's armoury: the firearms, their holsters and magazines,
 * the projectiles, bows, cannon and clubs, and the blades, shields, polearms
 * and pell, each every kind of its producers at the middle of their bands. The
 * stage carriers, tokens, bows and clubs are built by their named producers
 * under their saved kind names.
 *
 * @returns The subjects by name, in the catalog's order.
 */
export function archetypeCaptureArmoury(): Readonly<
  Record<string, ArchetypeCaptureSubjectFactory>
> {
  return {
    weapons: (): IArchetypeCaptureSubject => createStillArchetypeCaptureSubject({
      ...archetypeCaptureKinds(
        "handgun",
        AutoMovieArchetypeHandgun.FRAMES,
        (frame: AutoMovieArchetypeHandgun.Frame): AutoMovieArchetype =>
          requireArchetypeFixture(AutoMovieArchetypeHandgun.create({ frame })),
      ),
      ...archetypeCaptureKinds(
        "holster",
        AutoMovieArchetypeHolster.KINDS,
        (kind: AutoMovieArchetypeHolster.Kind): AutoMovieArchetype =>
          carrier(kind),
      ),
      ...archetypeCaptureKinds(
        "magazine",
        AutoMovieArchetypeMagazine.KINDS,
        (kind: AutoMovieArchetypeMagazine.Kind): AutoMovieArchetype =>
          requireArchetypeFixture(AutoMovieArchetypeMagazine.create({ kind })),
      ),
      ...archetypeCaptureKinds(
        "projectile",
        AutoMovieArchetypeProjectile.KINDS,
        (kind: AutoMovieArchetypeProjectile.Kind): AutoMovieArchetype =>
          token(kind),
      ),
      ...archetypeCaptureKinds(
        "bow",
        AutoMovieArchetypeBow.KINDS,
        (kind: AutoMovieArchetypeBow.Kind): AutoMovieArchetype => bow(kind),
      ),
      ...archetypeCaptureKinds(
        "cannon",
        AutoMovieArchetypeCannon.KINDS,
        (kind: AutoMovieArchetypeCannon.Kind): AutoMovieArchetype =>
          requireArchetypeFixture(AutoMovieArchetypeCannon.create({ kind })),
      ),
      ...archetypeCaptureKinds(
        "longGun",
        AutoMovieArchetypeLongGun.KINDS,
        (kind: AutoMovieArchetypeLongGun.Kind): AutoMovieArchetype =>
          requireArchetypeFixture(AutoMovieArchetypeLongGun.create({ kind })),
      ),
      ...archetypeCaptureKinds(
        "club",
        AutoMovieArchetypeClub.KINDS,
        (kind: AutoMovieArchetypeClub.Kind): AutoMovieArchetype => club(kind),
      ),
    }),
    blades: (): IArchetypeCaptureSubject => createStillArchetypeCaptureSubject({
      ...archetypeCaptureKinds(
        "sword",
        AutoMovieArchetypeSword.KINDS,
        (kind: AutoMovieArchetypeSword.Kind): AutoMovieArchetype =>
          requireArchetypeFixture(AutoMovieArchetypeSword.create({ kind })),
      ),
      ...archetypeCaptureKinds(
        "shield",
        AutoMovieArchetypeShield.KINDS,
        (kind: AutoMovieArchetypeShield.Kind): AutoMovieArchetype =>
          requireArchetypeFixture(AutoMovieArchetypeShield.create({ kind })),
      ),
      ...archetypeCaptureKinds(
        "polearm",
        AutoMovieArchetypePolearm.KINDS,
        (kind: AutoMovieArchetypePolearm.Kind): AutoMovieArchetype =>
          requireArchetypeFixture(AutoMovieArchetypePolearm.create({ kind })),
      ),
      pell: requireArchetypeFixture(AutoMovieArchetypePell.create()),
    }),
  };
}

/*
 * The named carrier for each saved holster kind.
 */
function carrier(kind: AutoMovieArchetypeHolster.Kind): AutoMovieArchetype {
  if (kind === "scabbard" || kind === "sheath")
    return requireArchetypeFixture(AutoMovieArchetypeStageBladeCarrier.create({ kind }));
  if (kind === "quiver") return requireArchetypeFixture(AutoMovieArchetypeStageQuiver.create());
  if (kind === "pouch") return requireArchetypeFixture(AutoMovieArchetypeStagePouch.create());
  return requireArchetypeFixture(AutoMovieArchetypeStageHolster.create());
}

/*
 * The named inert token for each saved projectile kind.
 */
function token(kind: AutoMovieArchetypeProjectile.Kind): AutoMovieArchetype {
  if (kind === "arrow" || kind === "bolt")
    return requireArchetypeFixture(AutoMovieArchetypeStageShaftToken.create({ kind }));
  if (kind === "ball") return requireArchetypeFixture(AutoMovieArchetypeStageBallProp.create());
  if (kind === "roundShot") return requireArchetypeFixture(AutoMovieArchetypeStageRoundProp.create());
  if (kind === "grenade") return requireArchetypeFixture(AutoMovieArchetypeStageGrenadeProp.create());
  if (kind === "cartridge")
    return requireArchetypeFixture(AutoMovieArchetypeStageCartridgeProp.create());
  return requireArchetypeFixture(AutoMovieArchetypeStageStoneProp.create());
}

/*
 * The named bow silhouette for each saved bow kind.
 */
function bow(kind: AutoMovieArchetypeBow.Kind): AutoMovieArchetype {
  return kind === "crossbow"
    ? requireArchetypeFixture(AutoMovieArchetypeStageStockBowProp.create())
    : requireArchetypeFixture(AutoMovieArchetypeStageHandBowProp.create({ kind }));
}

/*
 * The named bat or baton for each saved club kind.
 */
function club(kind: AutoMovieArchetypeClub.Kind): AutoMovieArchetype {
  return kind === "bat"
    ? requireArchetypeFixture(AutoMovieArchetypeBaseballBat.create())
    : requireArchetypeFixture(AutoMovieArchetypePracticeBaton.create());
}
