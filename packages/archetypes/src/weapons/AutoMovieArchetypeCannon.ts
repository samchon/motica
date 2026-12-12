import type {
  IAutoMovieMotionProp,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { CANNON_BANDS } from "../internal/stage-mechanisms/CANNON_BANDS";
import { CANNON_MODELS } from "../internal/stage-mechanisms/CANNON_MODELS";
import { CANNON_UNITS } from "../internal/stage-mechanisms/CANNON_UNITS";
import { cannonRecoil } from "../internal/stage-mechanisms/cannonRecoil";
import { cannonTowing } from "../internal/stage-mechanisms/cannonTowing";
import { createCannonArchetype } from "../internal/stage-mechanisms/createCannonArchetype";
import { launchCannonArchetype } from "../internal/stage-mechanisms/launchCannonArchetype";
import type { ArchetypeTowingSupport } from "../internal/towing-geometry/ArchetypeTowingSupport";
import { prepareArchetypeOperation } from "../internal/seeded-parameters/prepareArchetypeOperation";

/** Constructs the cannon archetype from its recipe. */
export namespace AutoMovieArchetypeCannon {
  /**
   * A cannon on its carriage: the 6-pdr bronze field gun, Model 1839-1844, on
   * its M1841 carriage, as the 1862 Ordnance Manual gives them.
   *
   * The gun stands on level ground, its axle across `X` at the origin's `Z`,
   * its muzzle toward `+Z`. `muzzle` is the muzzle's face, `+Y` along the bore;
   * `vent` is the vent's outer orifice on the breech, `+Y` out along the vent,
   * which leans to the rear; both ride `elevation`, a hinge on the trunnions'
   * axis whose positive travel raises the muzzle up to the manual's 12 degrees
   * and whose reverse lowers it its 8 degrees below level.
   *
   * The elevating `screw` is the driver. Turning its handle sinks its head by
   * the pitch times its turns; `screwRise` translates it in its brass box, and
   * `elevation` follows the base ring's reference height through a table at
   * every whole degree. The pitch is borrowed from the mountain howitzer's
   * screw, provisional (`FIELD_GUN_SCREW`). The table models vertical coupling;
   * the ring's breadth and the screw head's full contact geometry remain
   * unread. The elevation coupling is reversible, so an author may name either
   * the screw or the desired elevation in a state, but never both; existing
   * elevation-based launches use the same relation. The handle rides the
   * translated head.
   *
   * `trail` is the top of the trail's end, where the trail handspike bears to
   * traverse the piece; where the pointing rings sit on it is unread. The
   * friction `primer` stands in the vent and the `lanyard`'s toggle 12 ft
   * behind it fires it when drawn by the wire's length; the `handspike`, the
   * `limber`'s pintle seat, the `axle` and each wheel's top (`leftWheel`,
   * `rightWheel`) are the crew's other contacts. `muzzleVelocity`, `recoil` and
   * `ball` are the manual's and Gibbon's. `leftSpin` and `rightSpin` turn the
   * wheels on the axle, a positive turn rolling them forward. The gun rests on
   * its iron tires and its wooden trail, two materials, so its body carries no
   * friction.
   *
   * @param params The kind and any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeCannon.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeCannon.Affordance,
    AutoMovieArchetypeCannon.Dimension
  > {
    return createCannonArchetype(params, seed);
  }

  /**
   * The kinds of cannon:
   *
   * - `fieldGun`: the 6-pdr field gun.
   * - `navalGun`: a 32-pounder naval gun on its truck carriage.
   * - `mortar`: a mortar on its bed.
   * - `swivelGun`: a swivel gun on its yoke.
   */
  export type Kind = "fieldGun" | "navalGun" | "mortar" | "swivelGun";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = [
    "fieldGun",
    "navalGun",
    "mortar",
    "swivelGun",
  ];

  /**
   * The read model names each kind selects from in `MODELS`, `never` for a kind
   * without read models.
   */
  export interface IKindModels {
    /** None: a field gun has no read models. */
    fieldGun: never;

    /** None: a naval gun has no read models. */
    navalGun: never;

    /** The US 10-inch siege mortar and the 24-pounder Coehorn, model 1841. */
    mortar: "siege10" | "coehorn24";

    /** None: a swivel gun has no read models. */
    swivelGun: never;
  }

  /**
   * The read mortars: the US 10-inch siege mortar and the 24-pounder Coehorn,
   * model 1841.
   */
  export type Model = IKindModels[Kind];

  /**
   * Each kind's models whole: the 10-inch siege mortar's 10 in bore, 28 in
   * length and 1,852 lb, on its cast-iron bed 51.8 by 40 in of 1,830 lb, and
   * the Coehorn's 5.82 in bore, 16.32 in length and 164 lb, on its oak bed 31
   * by 15 in of 132 lb (the 1861 Ordnance Manual, p. 21 for the mortars' bores,
   * lengths and weights and p. 77 for their beds,
   * https://archive.org/details/cu31924031187887; each mass the mortar's with
   * its bed's). The guns have none.
   */
  export const MODELS: Readonly<{
    [K in Kind]?: Readonly<
      Record<IKindModels[K], Readonly<Partial<Record<Dimension, number>>>>
    >;
  }> = CANNON_MODELS;

  /**
   * The affordance ids:
   *
   * - `muzzle`: the muzzle's face, a socket the sponge, the cartridge, the ball
   *   and the rammer enter, `+Y` out along the bore, its `depth` the bore's
   *   length on the field gun; it rides `elevation`.
   * - `vent`: the vent's outer orifice, a socket the priming wire and the primer
   *   enter, `+Y` out along the vent; it rides `elevation`.
   * - `primer`: the friction primer's wire eye at its long tube's top, standing
   *   in the vent, where the lanyard's hook takes it; it rides `elevation`.
   * - `lanyard`: the lanyard's toggle at its read 12 ft straight back from the
   *   primer, a slider the firing hand draws back by the friction wire's read
   *   length.
   * - `handspike`: the trail handspike where the hands take it behind the trail's
   *   end, to traverse the piece.
   * - `limber`: the trail's end from below, where a limber's pintle takes it.
   * - `axle`: the axle's middle, from which the carriage is drawn.
   * - `leftWheel`, `rightWheel`: each wheel's top, where a cannoneer takes the
   *   spokes to run the gun up; each rides its wheel's spin.
   * - `traverse`: a swivel gun's pin turning about the vertical in its socket;
   *   its `elevation` rides it.
   * - `tiller`: a swivel gun's tiller behind the breech, where the hand pans and
   *   tilts it; it rides `elevation`.
   * - `recoil`: a field gun's whole carriage running back along the ground by its
   *   `recoil`, a slider every other part and contact rides;
   *   `AutoMovieArchetypeCannon.recoil` drives it after a shot.
   * - `elevation`: the tube's hinge on the trunnions' axis, raising the muzzle
   *   and, in reverse, lowering it.
   * - `screwRise`: the elevating screw rising and sinking in its box with the
   *   elevation.
   * - `screw`: the independent elevating screw's handle; its turns drive the
   *   elevation and its head's rise by the screw's pitch.
   * - `trail`: the top of the trail's end, where the handspike bears.
   * - `leftSpin`, `rightSpin`: the wheels' turns on the axle.
   */
  export type Affordance =
    | "muzzle"
    | "vent"
    | "elevation"
    | "screwRise"
    | "screw"
    | "trail"
    | "leftSpin"
    | "rightSpin"
    | "primer"
    | "lanyard"
    | "handspike"
    | "limber"
    | "axle"
    | "leftWheel"
    | "rightWheel"
    | "traverse"
    | "tiller"
    | "recoil";

  /**
   * The dimensions, metres unless stated:
   *
   * - `length`: the tube's whole length.
   * - `trunnionHeight`: the trunnions' axis above the ground.
   * - `wheelDiameter`: the wheels' height.
   * - `track`: between the wheels.
   * - `muzzleVelocity`: the shot's speed leaving the muzzle at the service
   *   charge, metres per second.
   * - `recoil`: how far the carriage runs back on firing.
   * - `ball`: the shot's diameter, the calibre of the round shot it fires.
   * - `bore`: the bore's diameter.
   * - `frontWheelDiameter`: a naval carriage's fore trucks; `wheelDiameter` is
   *   then its hind trucks'.
   * - `bedLength`, `bedWidth`: a mortar bed's length and width over its
   *   manoeuvring bolts.
   * - `mass`: the gun and its carriage without implements, kilograms.
   */
  export type Dimension =
    | "length"
    | "trunnionHeight"
    | "wheelDiameter"
    | "track"
    | "muzzleVelocity"
    | "recoil"
    | "ball"
    | "bore"
    | "frontWheelDiameter"
    | "bedLength"
    | "bedWidth"
    | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = CANNON_UNITS;

  /** The parameters: the kind, and any dimension fixed to its value. */
  export type IParams = {
    [K in Kind]: IKindParams<K>;
  }[Kind];

  /** One kind's parameters, offering only the models that kind reads. */
  export interface IKindParams<K extends Kind> extends Partial<
    Record<Dimension, number>
  > {
    /** Which cannon. */
    kind: K;

    /** Which read mortar; drawn from the seed when absent. The guns have none. */
    model?: IKindModels[K];

    /** The model's id, unique in a scene; `cannon` when absent. */
    id?: string;
  }

  /**
   * The band of each dimension a model leaves, by kind: each a read figure, the
   * provisional ones marked with their reason.
   */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = CANNON_BANDS;

  /**
   * Where and how a shot leaves the muzzle: the muzzle's place, the bore's
   * direction, the speed and the shot's diameter.
   */
  export interface ILaunch {
    /** The muzzle's face, in the gun's space. */
    origin: IAutoMovieVector3;

    /** The bore's direction out of the muzzle, a unit vector. */
    direction: IAutoMovieVector3;

    /** The shot's speed leaving the muzzle, metres per second. */
    speed: number;

    /**
     * The known shot diameter, metres, from the gun's `ball`; a bore is not a
     * substitute for the shot.
     */
    calibre: number;
  }

  /**
   * The launch of a shot from a gun at an articulation state, from the muzzle
   * along the bore at its muzzle velocity: `cannonLaunch`, which refuses a kind
   * that publishes no muzzle velocity.
   */
  export function launch(
    gun: AutoMovieArchetype<Affordance, Dimension>,
    state: Readonly<Partial<Record<Affordance, number>>> | undefined = undefined,
  ): AutoMovieArchetype.IAdmission<ILaunch> {
    return launchCannonArchetype(gun, state);
  }

  /**
   * A field gun's recoil after a shot as the track a prop law plays
   * (`AutoMovieMotionProp.articulate`), run back from rest by its read recoil
   * and braked evenly to rest: `cannonRecoil`, which refuses a gun without a
   * `recoil` slider.
   */
  export function recoil(
    gun: AutoMovieArchetype<Affordance, Dimension>,
    start: number,
  ): IAutoMovieMotionProp.ITrack<Affordance> {
    return cannonRecoil(gun, start);
  }

  /**
   * Field-gun axle support for generic towing; cannonTowing admits its kind.
   *
   * @param gun Neutral fieldGun output; its trail coupling lies behind its own
   *   +Z direction.
   * @returns An independent model-space metre axle supporting rigid body pitch
   *   with both wheels grounded; generic towing derives the reverse trail-first
   *   orientation.
   * @throws {RangeError} For another producer/kind or invalid wheel-axis
   *   geometry.
   * The failure reports these input findings. If a required wheel-spin affordance is
   *   absent.
   */
  export function towing(
    gun: AutoMovieArchetype<Affordance, Dimension>,
  ): AutoMovieArchetype.IAdmission<ArchetypeTowingSupport<Affordance>> {
    return prepareArchetypeOperation(() => cannonTowing(gun));
  }
}
