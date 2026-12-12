import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { PROJECTILE_BANDS } from "../internal/projectile-geometry/PROJECTILE_BANDS";
import { createProjectileArchetype } from "../internal/seeded-parameters/createProjectileArchetype";
import { PROJECTILE_ASH } from "../internal/stage-prop-geometry/PROJECTILE_ASH";
import { PROJECTILE_FLIGHT } from "../internal/stage-prop-geometry/PROJECTILE_FLIGHT";
import { PROJECTILE_FUZE } from "../internal/stage-prop-geometry/PROJECTILE_FUZE";
import { PROJECTILE_MODELS } from "../internal/stage-prop-geometry/PROJECTILE_MODELS";
import { PROJECTILE_OUTCOME } from "../internal/stage-prop-geometry/PROJECTILE_OUTCOME";
import { PROJECTILE_STEEL_OVER_ASH } from "../internal/stage-prop-geometry/PROJECTILE_STEEL_OVER_ASH";
import { PROJECTILE_UNITS } from "../internal/stage-prop-geometry/PROJECTILE_UNITS";
import { projectileFlight } from "../internal/stage-prop-geometry/projectileFlight";
import { AutoMovieArchetypeStageBallProp } from "./AutoMovieArchetypeStageBallProp";
import { AutoMovieArchetypeStageCartridgeProp } from "./AutoMovieArchetypeStageCartridgeProp";
import { AutoMovieArchetypeStageGrenadeProp } from "./AutoMovieArchetypeStageGrenadeProp";
import { AutoMovieArchetypeStageRoundProp } from "./AutoMovieArchetypeStageRoundProp";
import { AutoMovieArchetypeStageShaftToken } from "./AutoMovieArchetypeStageShaftToken";
import { AutoMovieArchetypeStageStoneProp } from "./AutoMovieArchetypeStageStoneProp";

/** Constructs the projectile archetype from its recipe. */
export namespace AutoMovieArchetypeProjectile {
  /**
   * Something a weapon launches or a hand throws, or a soldier loads: a musket
   * ball, an arrow, a crossbow bolt, a field gun's round shot, a hand grenade,
   * a throwing stone or a musket's paper cartridge.
   *
   * A ball, a shot and a stone rest on the floor of their own space on their
   * lowest point; `body` is the ball pinched between the fingers, the shot
   * taken in two hands, or the stone closed round in one hand. A stone is a
   * ball of granite whose mass is drawn and whose diameter follows from that
   * mass at its drawn specific gravity, so a heavier stone is bigger; it rests
   * on stone, so its body's friction is granite's on concrete. A grenade rests
   * on its body with its fuze up, its `body` closed round in one hand; its pin
   * and lever wait for a source of their size and pull, and its 4 to 5 s fuze
   * delay is its data sheet's, for the throw that reads it. An arrow or a bolt
   * stands along `+Y` from its butt at the origin to its point: `shaft` is its
   * shaft, held anywhere along it; `nock` is its butt, facing down along it,
   * which sits on a bow's or a crossbow's string; `tip` is its point, `+Y`
   * along it. An arrow's and a bolt's shaft is wood, a bolt's head steel, and a
   * shot and a grenade iron or steel, as their records state; each rests on
   * that material, an arrow and a bolt on the wooden butt of its shaft, so its
   * body's friction is that material's on concrete; a ball's lead has no
   * measured pair, so its body carries no friction. A projectile is an ordinary
   * archetype: it moves only by a grip or a flight, never by itself, and its
   * flight data is its model body's (`flight`): its drag, its restitution where
   * it bounces or rolls and its depth where it sticks, each only where a source
   * read it, with how it is held in flight and how its flight ends (`ATTITUDE`,
   * `OUTCOME`), for a flight law to run. A cartridge, the paper tube of a
   * musket's ball and powder, stands along `+Y` from its ball end at the origin
   * to its powder end: `grip` is its paper pinched between the thumb and two
   * fingers, and `end` its powder end, which the teeth bite off to prime and
   * load ("Bring it to the mouth ... and bite off the top of it", Duane, A
   * Military Dictionary, 1810); it is loaded, never launched, so it carries no
   * flight data.
   *
   * @param params The kind, the read object where the kind has several, and any
   *   dimension the author fixes.
   * @param seed The seed that picks the object left free and draws every
   *   dimension left free inside its band; absent, the first object and the
   *   middle of each band.
   * @returns The admitted screen prop or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeProjectile.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeProjectile.Affordance,
    AutoMovieArchetypeProjectile.Dimension
  > {
    return createProjectileArchetype(params, seed);
  }

  /** The canonical factories for saved kinds, read after the catalogue loads. */
  export const PRODUCERS = {
    get ball(): typeof AutoMovieArchetypeStageBallProp.create {
      return AutoMovieArchetypeStageBallProp.create;
    },
    get arrow(): typeof AutoMovieArchetypeStageShaftToken.create {
      return AutoMovieArchetypeStageShaftToken.create;
    },
    get bolt(): typeof AutoMovieArchetypeStageShaftToken.create {
      return AutoMovieArchetypeStageShaftToken.create;
    },
    get roundShot(): typeof AutoMovieArchetypeStageRoundProp.create {
      return AutoMovieArchetypeStageRoundProp.create;
    },
    get grenade(): typeof AutoMovieArchetypeStageGrenadeProp.create {
      return AutoMovieArchetypeStageGrenadeProp.create;
    },
    get cartridge(): typeof AutoMovieArchetypeStageCartridgeProp.create {
      return AutoMovieArchetypeStageCartridgeProp.create;
    },
    get stone(): typeof AutoMovieArchetypeStageStoneProp.create {
      return AutoMovieArchetypeStageStoneProp.create;
    },
  } satisfies Readonly<Record<Kind, unknown>>;

  /**
   * The kinds: a musket `ball`, an `arrow`, a crossbow `bolt`, a field gun's
   * `roundShot`, a hand `grenade`, a musket's paper `cartridge` and a
   * hand-thrown `stone`.
   */
  export type Kind =
    | "ball"
    | "arrow"
    | "bolt"
    | "roundShot"
    | "grenade"
    | "cartridge"
    | "stone";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = [
    "ball",
    "arrow",
    "bolt",
    "roundShot",
    "grenade",
    "cartridge",
    "stone",
  ];

  /**
   * A grenade fuze's radius as a share of the body's diameter: a construction
   * estimate that no act reads and no band declares; the fuze's height is the
   * data sheet's length less the body.
   */
  export const FUZE: number = PROJECTILE_FUZE;

  /**
   * European ash's density at 12 % moisture, kilograms per cubic metre (The
   * Wood Database, https://www.wood-database.com/european-ash/), the Met's
   * bolts being steel on oak and ash.
   */
  export const ASH: number = PROJECTILE_ASH;

  /**
   * A bolt's steel head's density (`AutoMovieArchetypeDensity.STEEL`) over its
   * ash shaft's, which places the bolt's balance toward its head.
   */
  export const STEEL_OVER_ASH: number = PROJECTILE_STEEL_OVER_ASH;

  /**
   * How each launched kind is held in flight: `velocity`, its axis along its
   * velocity, point first, as an arrow and a bolt fly; `free`, turning as it
   * will, as a sphere does. A cartridge is loaded, not launched, so it has
   * none.
   */
  export const ATTITUDE: Readonly<
    Record<Exclude<Kind, "cartridge">, "velocity" | "free">
  > = {
    ball: "free",
    arrow: "velocity",
    bolt: "velocity",
    roundShot: "free",
    grenade: "free",
    stone: "free",
  };

  /**
   * How each launched kind's flight ends: `stick`, it embeds where it strikes;
   * `bounce`, it rebounds and then rolls, as a round shot and a stone do;
   * `roll`, it rolls where it lands. A cartridge is loaded, not launched, so it
   * has none.
   */
  export const OUTCOME: Readonly<
    Record<Exclude<Kind, "cartridge">, "stick" | "bounce" | "roll">
  > = PROJECTILE_OUTCOME;

  /**
   * The flight data read, each with its source, metres and dimensionless
   * coefficients:
   *
   * - `sphere`: a sphere's drag coefficient, 0.47, "spheres exhibit a roughly
   *   constant drag with a CD value ~0.47" against the cross-sectional area (A.
   *   R. Collins, Cannonball Aerodynamic Drag,
   *   https://arc.id.au/CannonballDrag.html, on Miller and Bailey, J. Fluid
   *   Mech. 1979), inside NASA Glenn's ".07 to .5" on the projected frontal
   *   area
   *   (https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/shape-effects-on-drag/);
   *   provisional for a musket ball, whose supersonic flight Collins puts near
   *   1, for a grenade, whose fuze and lever are not counted, and for a stone,
   *   a rough spheroid rather than a smooth sphere.
   * - `arrow`: an arrow's drag coefficient, "about 1.5 for Re > 1.0 × 10^4" with
   *   a laminar boundary layer (Miyazaki et al., Aerodynamic properties of an
   *   archery arrow, Sports Engineering 16(1):43-54, 2013, abstract,
   *   https://www.bisp-surf.de/Record/PU201304002489); its reference area,
   *   which the abstract does not state, taken as the shaft's cross-section,
   *   provisional.
   * - `ballEmbed`: a musket ball's depth in wood, ".626-inch ball embedded ¾ inch
   *   in a dry loblolly pine post" (Scott et al., Colonial Era Firearm Bullet
   *   Performance, American Society of Arms Collectors, 2017, rev. 2024, p. 72,
   *   https://americansocietyofarmscollectors.org/wp-content/uploads/2024/07/I-Roundball-Shooting-Phase-1-Report-Revised-3-20-24.pdf).
   * - `arrowEmbed`: an arrow's depth in wood, a target arrow from a 65 lb bow at
   *   7 yards through an oak board 1 in thick, "a total depth of 2 inches"
   *   (Pope, A Study of Bows and Arrows, 1923, p. 357,
   *   https://digitalassets.lib.berkeley.edu/anthpubs/ucb/text/ucp013-011.pdf).
   * - `shotEmbed`: a round shot's least depth in earth, "a 6-pounder from 3½ feet
   *   to 4½ feet; ... 12-pounder from 8½ feet to 10 feet" in "common earth, dug
   *   up and well rammed" (Griffiths, The Artillerist's Manual, 1856, p. 199,
   *   https://www.gutenberg.org/ebooks/73341), the least of each range.
   * - `ground`: a restitution for a sphere striking soil, 0.30, the rockfall
   *   default for soil (Benoît et al., Evaluation of coefficients of
   *   restitution for rockfall modeling, 20th ICSMGE, 2022, p. 2381, Table 2,
   *   https://www.issmge.org/uploads/publications/1/120/ICSMGE_2022-408.pdf),
   *   measured on rock blocks, so read for a stone and provisional for iron
   *   shot and a grenade.
   *
   * Searched for #3482 without a figure, so left absent: a Mary Rose
   * arrowhead's size and mass, which would place an arrow's balance ahead of
   * its middle (Weapons of Warre's arrowhead chapter is not online; the
   * Fletchers' Company's Mary Rose page gives none, its heads having corroded
   * away); a crossbow bolt's drag (Mukaiyama et al. 2011's wind-tunnel study
   * was seen only in search results) and its depth in a target; a sphere's
   * rolling resistance on grass or ground; an iron, lead or grenade body's
   * restitution on ground measured as such; the M67 safety pin's pull and
   * travel (TM 43-0001-29 and FM 3-23.30 give the fuze's 4 to 5 s and the pin's
   * spread end, not its size; MIL-F-63446B's 1 to 8 lb is for the M230 and M231
   * practice fuzes).
   */
  export const FLIGHT: Readonly<IFlight> = PROJECTILE_FLIGHT;

  /**
   * A launched kind's flight data for its body, from its read object and its
   * radius in metres: `projectileFlight`.
   */
  export function flight(
    kind: Exclude<Kind, "cartridge">,
    model: Model | undefined,
    radius: number,
  ): IFlightResult {
    return projectileFlight(kind, model, radius);
  }

  /**
   * A launched body's flight data, each part present only where `FLIGHT` reads
   * it for the kind.
   */
  export interface IFlightResult {
    /** Its air drag; absent for a bolt. */
    drag?: IFlightDrag;

    /** Its restitution on the ground; absent for a kind that sticks. */
    restitution?: number;

    /** How it sticks where it strikes; absent for a kind with no depth. */
    outcome?: IFlightOutcome;
  }

  /** A launched body's air drag. */
  export interface IFlightDrag {
    /** The dimensionless drag coefficient. */
    coefficient: number;

    /**
     * The reference area, square metres: the cross-section of the sphere or
     * the shaft.
     */
    area: number;
  }

  /** How a launched body sticks where it strikes. */
  export interface IFlightOutcome {
    /** The depth it embeds, metres. */
    embed?: number;
  }

  /**
   * The read model names each kind selects from in `MODELS`, `never` for a kind
   * without read models.
   */
  export interface IKindModels {
    /** None: a ball has no read objects. */
    ball: never;

    /** The Westminster Abbey arrow and Mary Rose arrow AZ472/19. */
    arrow: "westminster" | "az472";

    /** The bolts NMM 11461 and Met 33754. */
    bolt: "nmm11461" | "met33754";

    /** The 6-pdr. and 12-pdr. field guns' shot. */
    roundShot: "sixPounder" | "twelvePounder";

    /** None: a grenade has no read objects. */
    grenade: never;

    /** None: a cartridge has no read objects. */
    cartridge: never;

    /** None: a stone has no read objects. */
    stone: never;
  }

  /**
   * The read objects by kind: an arrow's `westminster`, the Westminster Abbey
   * arrow, and `az472`, Mary Rose arrow AZ472/19; a bolt's `nmm11461` and
   * `met33754`, NMM 11461 and Met 33754; a round shot's `sixPounder` and
   * `twelvePounder`, the 6-pdr. and 12-pdr. field guns' shot.
   */
  export type Model = IKindModels[Kind];

  /**
   * Each kind's read objects whole, the default first:
   *
   * - Arrows (Aston and Spencer, pp. 27-29): the Westminster Abbey arrow, 11 mm
   *   across at the shoulder and 50 g; AZ472/19, 62.5 g.
   * - Bolts: NMM 11461, 360 mm, its head 77 mm and its shaft 13.6 mm across
   *   (https://collectie.nmm.nl/nl/collectie/detail/227252/), its head as wide
   *   as the shaft its socket takes and its mass derived as the projectile's
   *   documentation states; Met 33754, 43.7 cm, its head 6.6 by 1.9 cm, 74 g
   *   (https://collectionapi.metmuseum.org/public/collection/v1/objects/33754).
   * - Round shot, "a solid sphere of cast-iron" (Roberts, Hand-book of Artillery,
   *   1863, https://gutenberg.org/cache/epub/71575/pg71575.txt): the 6-pdr.'s
   *   3.58 in and 6.1 lb, the 12-pdr.'s 4.52 in and 12.3 lb.
   */
  export const MODELS: Readonly<{
    [K in Kind]?: Readonly<
      Record<IKindModels[K], Readonly<Partial<Record<Dimension, number>>>>
    >;
  }> = PROJECTILE_MODELS;

  /**
   * The affordance ids:
   *
   * - `body`: a ball, a shot, a grenade's body or a stone, taken from `-X`.
   * - `shaft`: an arrow's or a bolt's shaft, taken from `-Z` anywhere along it.
   * - `nock`: an arrow's or a bolt's butt, facing down along it.
   * - `nockGrip`: an arrow's or a bolt's shaft just ahead of its nock, pinched
   *   there to set the nock on a string.
   * - `tip`: an arrow's or a bolt's point, `+Y` along it.
   * - `grip`: a cartridge's paper, pinched between the thumb and two fingers.
   * - `end`: a cartridge's powder end, `+Y` out along it, which the teeth tear
   *   open.
   */
  export type Affordance =
    | "body"
    | "shaft"
    | "nock"
    | "nockGrip"
    | "tip"
    | "grip"
    | "end";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `diameter`: a ball's, a shot's or a grenade's body across, an arrow's or a
   *   bolt's shaft across; a stone's, derived from its mass and specific
   *   gravity.
   * - `length`: an arrow's or a bolt's, butt to point; a grenade's, base to fuze
   *   top; a cartridge's, ball end to powder end.
   * - `head`: a bolt's head along it.
   * - `headWidth`: a bolt's head across, drawn round.
   * - `gravity`: a stone's specific gravity, its density over water's.
   * - `mass`: kilograms.
   */
  export type Dimension =
    | "diameter"
    | "length"
    | "head"
    | "headWidth"
    | "gravity"
    | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = PROJECTILE_UNITS;

  /**
   * The parameters: the kind, the read object, and any free dimension fixed to
   * a value inside its band.
   */
  export type IParams = {
    [K in Kind]: IKindParams<K>;
  }[Kind];

  /** One kind's parameters, offering only the models that kind reads. */
  export interface IKindParams<K extends Kind> extends Partial<
    Record<Dimension, number>
  > {
    /** Which projectile. */
    kind: K;

    /**
     * Which of an arrow's, a bolt's or a round shot's read objects; picked from
     * the seed when absent.
     */
    model?: IKindModels[K];

    /** The model's id, unique in a scene; `projectile` when absent. */
    id?: string;
  }

  /**
   * The band of each free dimension an object leaves, by kind: an arrow's and a
   * bolt's provisional bands are drawn only for the object that does not give
   * the figure.
   */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = PROJECTILE_BANDS;

  /** The read drag, embedding and restitution data, the shape of `FLIGHT`. */
  export interface IFlight {
    /** A sphere's drag coefficient on its cross-sectional area. */
    sphere: number;

    /** An arrow's drag coefficient on its shaft's cross-section. */
    arrow: number;

    /** A musket ball's depth in wood, metres. */
    ballEmbed: number;

    /** An arrow's depth in wood, metres. */
    arrowEmbed: number;

    /** A round shot's least depth in earth by read shot, metres. */
    shotEmbed: Readonly<Partial<Record<Model, number>>>;

    /**
     * The normal restitution of a sphere striking soil: the ratio of rebound to
     * impact speed, from 0 to 1.
     *
     * @minimum 0
     * @maximum 1
     */
    ground: number;
  }
}
