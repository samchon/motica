import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { HOLSTER_MODELS } from "../internal/costume-fittings/HOLSTER_MODELS";
import { HOLSTER_SCABBARD_BLADES } from "../internal/costume-fittings/HOLSTER_SCABBARD_BLADES";
import { HOLSTER_SHEATH_BLADES } from "../internal/costume-fittings/HOLSTER_SHEATH_BLADES";
import { HOLSTER_SLOTS } from "../internal/costume-fittings/HOLSTER_SLOTS";
import { HOLSTER_THROAT } from "../internal/costume-fittings/HOLSTER_THROAT";
import { HOLSTER_THROAT_LIP } from "../internal/costume-fittings/HOLSTER_THROAT_LIP";
import { HOLSTER_UNITS } from "../internal/costume-fittings/HOLSTER_UNITS";
import { createHolsterArchetype } from "../internal/seeded-parameters/createHolsterArchetype";
import { HOLSTER_BANDS } from "../internal/wearable-geometry/HOLSTER_BANDS";
import { HOLSTER_BLADES } from "../internal/wearable-geometry/HOLSTER_BLADES";
import { AutoMovieArchetypeStageBladeCarrier } from "./AutoMovieArchetypeStageBladeCarrier";
import { AutoMovieArchetypeStageHolster } from "./AutoMovieArchetypeStageHolster";
import { AutoMovieArchetypeStagePouch } from "./AutoMovieArchetypeStagePouch";
import { AutoMovieArchetypeStageQuiver } from "./AutoMovieArchetypeStageQuiver";

/** Constructs the holster archetype from its recipe. */
export namespace AutoMovieArchetypeHolster {
  /**
   * A container worn on the body that a weapon or its ammunition is drawn from
   * and returned to: a belt holster for a handgun, a sword's scabbard, a
   * knife's or a dagger's sheath, an archer's quiver, or a soldier's cartridge
   * box.
   *
   * Each hangs with the wearer's body on its `-X` side and its front toward
   * `+Z`; `belt` is the loop or hanger it hangs by, facing the wearer. The item
   * in it is a separate prop: the container declares where that item sits, and
   * the act takes it. How each kind stands:
   *
   * - A holster hangs with the middle of its belt loop at the origin. Its
   *   `socket` is the mouth the pistol is drawn from and returned to, facing
   *   up, lowered or raised from the belt line by the `ride` dimension. It
   *   marks where the pistol's butt leaves the mouth; a holstered pistol lies
   *   muzzle down in the pouch, which the holstering act places, and no frame
   *   of `AutoMovieArchetypeHandgun` seats coincident on the socket to give
   *   that.
   * - A scabbard and a sheath stand on their tip (the chape) at the origin, the
   *   mouth straight up along `+Y` at the drawn length, the blade's flats
   *   toward `X`. `mouth` is the opening, facing up: a sheathed blade stands
   *   point down in it with its shoulder (`AutoMovieArchetypeSword`'s origin)
   *   on the mouth. `belt` is the hanger on the metal throat below the mouth. A
   *   throat held while the blade is drawn waits for a source of the throat's
   *   size. Its hanging angle is not modelled: it hangs straight, since no
   *   source read gives the angle a hanger sets.
   * - A quiver stands on its bottom at the origin, a tube open upward. `socket`
   *   is the mouth, facing up, and `slot1` to `slot<slots>` the places the
   *   arrows stand in it, each facing up on the mouth's plane; `belt` hangs it
   *   at a hip from its rim, and `strap` slings it across the back at its
   *   middle.
   * - A cartridge box stands on its bottom at the origin, its back against the
   *   wearer at `x = 0`, its length along `Z`. Its two tins' upper parts hold
   *   the loose cartridges standing: `slot1` to `slot<slots>` are their places,
   *   facing up at the box's top, the 2 x 1.35 in part's 6 in three rows of two
   *   and the 1.35 in square part's 4 in two of two. The `lid`, its flap, turns
   *   up and outward on a hinge along the box's back top edge; `strap` is the
   *   shoulder belt's loops at its back, and `belt` the same loops on a waist
   *   belt.
   *
   * @param params The kind, a holster's ride, the blade a scabbard or a sheath
   *   is made to, the number of slots of a quiver, and any dimension the author
   *   fixes.
   * @param seed The seed that picks the ride and the blade left free and draws
   *   every dimension left free inside its band; absent, the first ride, the
   *   first blade and the middle of each band.
   * @returns The admitted screen prop or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeHolster.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeHolster.Affordance,
    AutoMovieArchetypeHolster.Dimension
  > {
    return createHolsterArchetype(params, seed);
  }

  /** The canonical factories for saved kinds, read after the catalogue loads. */
  export const PRODUCERS = {
    get holster(): typeof AutoMovieArchetypeStageHolster.create {
      return AutoMovieArchetypeStageHolster.create;
    },
    get scabbard(): typeof AutoMovieArchetypeStageBladeCarrier.create {
      return AutoMovieArchetypeStageBladeCarrier.create;
    },
    get sheath(): typeof AutoMovieArchetypeStageBladeCarrier.create {
      return AutoMovieArchetypeStageBladeCarrier.create;
    },
    get quiver(): typeof AutoMovieArchetypeStageQuiver.create {
      return AutoMovieArchetypeStageQuiver.create;
    },
    get pouch(): typeof AutoMovieArchetypeStagePouch.create {
      return AutoMovieArchetypeStagePouch.create;
    },
  } satisfies Readonly<Record<Kind, unknown>>;

  /**
   * The kinds, each built by its own producer:
   *
   * - `holster`: a handgun's belt holster, `AutoMovieArchetypeStageHolster`.
   * - `scabbard`: a sword's scabbard, `AutoMovieArchetypeStageBladeCarrier`.
   * - `sheath`: a knife's or a dagger's sheath,
   *   `AutoMovieArchetypeStageBladeCarrier`.
   * - `quiver`: an archer's quiver, `AutoMovieArchetypeStageQuiver`.
   * - `pouch`: a worn pouch with a lid and slots, `AutoMovieArchetypeStagePouch`.
   */
  export type Kind = "holster" | "scabbard" | "sheath" | "quiver" | "pouch";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = [
    "holster",
    "scabbard",
    "sheath",
    "quiver",
    "pouch",
  ];

  /**
   * A scabbard's metal throat at the mouth, its length along the scabbard,
   * metres: an estimate.
   */
  export const THROAT: number = HOLSTER_THROAT;

  /**
   * How much wider and thicker the throat is than the body, metres: an
   * estimate.
   */
  export const THROAT_LIP: number = HOLSTER_THROAT_LIP;

  /**
   * How many items a kind with slots holds: its whole-number capacity and its
   * count when none is asked, kept together with no optional member so a kind
   * has both or neither; `create` reads it to admit and default the `slots`
   * parameter.
   */
  export interface ISlots {
    /**
     * The most items it holds, a whole number.
     *
     * @multipleOf 1
     */
    capacity: number;

    /** How many it holds when none are asked. */
    slots: number;
  }

  /**
   * The slots of the kinds that have them: a quiver at most the 50 arrows the
   * largest capacity seen claims, a dozen when none are asked.
   */
  export const SLOTS: Readonly<Partial<Record<Kind, ISlots>>> =
    HOLSTER_SLOTS;

  /**
   * The affordance ids:
   *
   * - `socket`: a holster's or a quiver's mouth, facing up.
   * - `mouth`: a scabbard's or a sheath's opening, facing up.
   * - `belt`: the hanger, facing the wearer on `-X`.
   * - `strap`: a quiver's sling, facing the wearer.
   * - `slot1` to `slot<slots>`: where each arrow stands in a quiver, or each
   *   loose cartridge in a cartridge box, facing up.
   * - `lid`: a cartridge box's flap, a hinge along its back top edge; a positive
   *   travel lifts it up and outward.
   */
  export type Affordance =
    | "socket"
    | "mouth"
    | "belt"
    | "strap"
    | "lid"
    | `slot${number}`;

  /**
   * The free dimensions, metres unless stated:
   *
   * - `ride`: a holster's mouth above the belt line; negative below it.
   * - `depth`: a holster's pouch from its mouth down.
   * - `length`: a scabbard's or a sheath's from the tip to the mouth; a quiver's
   *   from its bottom to its mouth.
   * - `width`: across a scabbard's blade from edge to back, along `Z`.
   * - `thickness`: across a scabbard's flats, along `X`.
   * - `diameter`: a quiver's.
   * - `mass`: kilograms.
   */
  export type Dimension =
    | "ride"
    | "depth"
    | "length"
    | "width"
    | "thickness"
    | "diameter"
    | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = HOLSTER_UNITS;

  /** A holster's ride heights: Safariland's low, mid and high ride. */
  export type Ride = "midRide" | "lowRide" | "highRide";

  /**
   * Each kind's rides whole, the default first: mid-ride puts the pistol's butt
   * level with the belt, low and high ride about 1.5 in lower and higher
   * (Safariland, Holster Ride Options,
   * https://inside.safariland.com/education/holster-ride-options/).
   */
  export const MODELS: Readonly<
    Partial<
      Record<
        Kind,
        Readonly<Record<Ride, Readonly<Partial<Record<Dimension, number>>>>>
      >
    >
  > = HOLSTER_MODELS;

  /**
   * The blades a scabbard is made to: `AutoMovieArchetypeSword`'s longswords
   * and arming swords, and a sabre, a katana and a rapier.
   */
  export type ScabbardBlade =
    | "crecy"
    | "regent"
    | "knight"
    | "poitiers"
    | "sabre"
    | "katana"
    | "rapier";

  /**
   * The blades a sheath is made to: `AutoMovieArchetypeSword`'s dagger and
   * knife.
   */
  export type SheathBlade = "dagger" | "knife";

  /** A blade a scabbard or a sheath is made to. */
  export type Blade = ScabbardBlade | SheathBlade;

  /**
   * Every blade a scabbard is made to, for a caller that reads them at run
   * time.
   */
  export const SCABBARD_BLADES: readonly ScabbardBlade[] =
    HOLSTER_SCABBARD_BLADES;

  /** Every blade a sheath is made to, for a caller that reads them at run time. */
  export const SHEATH_BLADES: readonly SheathBlade[] =
    HOLSTER_SHEATH_BLADES;

  /**
   * A scabbard's or a sheath's two bands made to one blade, both always given:
   * `length` from the tip to the mouth and `width` across the blade from edge
   * to back, each the blade's with the fit.
   */
  export type Fitted = Readonly<
    Record<"length" | "width", IAutoMovieArchetypeBand>
  >;

  /**
   * The blades by kind, the default first, each made with Wulflund's fit: a
   * read sword's figures whole, or a kind's blade bands moved out, provisional
   * where the blade's are.
   */
  export const BLADES: Readonly<IBlades> = HOLSTER_BLADES;

  /**
   * The parameters: the kind, a holster's ride, a scabbard's or a sheath's
   * blade, the slots, and any free dimension fixed to a value inside its band.
   */
  export type IParams =
    | IHolsterParams
    | IScabbardParams
    | ISheathParams
    | IQuiverParams
    | IPouchParams;

  /** A holster, the default carrier, with its ride. */
  export interface IHolsterParams extends ISharedParams {
    /** Which carrier; `holster` when absent. */
    kind?: "holster";

    /** A holster's ride; picked from the seed when absent. */
    model?: Ride;

    /** Never present: a holster is not made to a blade. */
    blade?: never;

    /** Never present: a holster has no slot count. */
    slots?: never;
  }

  /** A scabbard made to one of the scabbard blades. */
  export interface IScabbardParams extends ISharedParams {
    /** Selects the scabbard. */
    kind: "scabbard";

    /** The blade the scabbard is made to; picked from the seed when absent. */
    blade?: ScabbardBlade;

    /** Never present: a scabbard has no ride. */
    model?: never;

    /** Never present: a scabbard has no slot count. */
    slots?: never;
  }

  /** A sheath made to one of the sheath blades. */
  export interface ISheathParams extends ISharedParams {
    /** Selects the sheath. */
    kind: "sheath";

    /** The blade the sheath is made to; picked from the seed when absent. */
    blade?: SheathBlade;

    /** Never present: a sheath has no ride. */
    model?: never;

    /** Never present: a sheath has no slot count. */
    slots?: never;
  }

  /** A quiver with its arrow count. */
  export interface IQuiverParams extends ISharedParams {
    /** Selects the quiver. */
    kind: "quiver";

    /**
     * How many arrows the quiver holds, 1 to its `SLOTS` capacity, and that
     * table's count when absent.
     */
    slots?: number;

    /** Never present: a quiver has no ride. */
    model?: never;

    /** Never present: a quiver is not made to a blade. */
    blade?: never;
  }

  /** A cartridge box with its loose cartridge count. */
  export interface IPouchParams extends ISharedParams {
    /** Selects the cartridge box. */
    kind: "pouch";

    /**
     * How many cartridges the box holds, 1 to its `SLOTS` capacity, and that
     * table's count when absent.
     */
    slots?: number;

    /** Never present: a cartridge box has no ride. */
    model?: never;

    /** Never present: a cartridge box is not made to a blade. */
    blade?: never;
  }

  /** The band of each free dimension a ride or a blade leaves, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = HOLSTER_BANDS;

  /** The fitted blades of scabbards and sheaths, the shape of `BLADES`. */
  export interface IBlades {
    /** Each scabbard blade's fitted length and width bands. */
    scabbard: Readonly<Record<ScabbardBlade, Fitted>>;

    /** Each sheath blade's fitted length and width bands. */
    sheath: Readonly<Record<SheathBlade, Fitted>>;
  }

  /**
   * The parameters every carrier shares: the id and an override for any of the
   * carrier's dimensions, in that dimension's unit. An override out of its band
   * is refused, and each dimension left out comes from the fitted blade or is
   * drawn from the seed.
   */
  interface ISharedParams extends Partial<Record<Dimension, number>> {
    /** The model's id, unique in a scene; `holster` when absent. */
    id?: string;
  }
}
