import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeRide } from "../core/AutoMovieArchetypeRide";
import type { AutoMovieArchetypeTrajectory } from "../core/AutoMovieArchetypeTrajectory";
import type { IAutoMovieArchetypeRecord } from "../core/IAutoMovieArchetypeRecord";
import { EquineNodding } from "../internal/equine-body-placement/EquineNodding";
import type { EquineFootworkTechnique } from "../internal/equine-footing/EquineFootworkTechnique";
import type { IQuadrupedProportionsStance } from "../internal/quadruped-anatomy/IQuadrupedProportionsStance";
import { QUADRUPED_KINDS } from "../internal/quadruped-anatomy/QUADRUPED_KINDS";
import { QUADRUPED_SPECIES } from "../internal/quadruped-anatomy/QUADRUPED_SPECIES";
import { createQuadrupedArchetype } from "../internal/quadruped-anatomy/createQuadrupedArchetype";
import { speciesQuadrupedArchetype } from "../internal/quadruped-anatomy/speciesQuadrupedArchetype";
import type { IQuadrupedTimedCuesCue } from "../internal/quadruped-gait/IQuadrupedTimedCuesCue";
import type { IQuadrupedTimedCuesCued } from "../internal/quadruped-gait/IQuadrupedTimedCuesCued";
import type { CreateCohortQuadrupedAffordance as createCohortQuadrupedAffordance } from "../internal/quadruped-placement/CreateCohortQuadrupedAffordance";
import { QuadrupedRecord } from "../internal/quadruped-placement/QuadrupedRecord";
import { rideQuadruped } from "../internal/quadruped-placement/rideQuadruped";
import { AutoMovieArchetypeCamel } from "./AutoMovieArchetypeCamel";
import { AutoMovieArchetypeCat } from "./AutoMovieArchetypeCat";
import { AutoMovieArchetypeDeer } from "./AutoMovieArchetypeDeer";
import { AutoMovieArchetypeDog } from "./AutoMovieArchetypeDog";
import { AutoMovieArchetypeDonkey } from "./AutoMovieArchetypeDonkey";
import { AutoMovieArchetypeEquine } from "./AutoMovieArchetypeEquine";
import { AutoMovieArchetypeHorse } from "./AutoMovieArchetypeHorse";
import { AutoMovieArchetypeMule } from "./AutoMovieArchetypeMule";
import { AutoMovieArchetypeOx } from "./AutoMovieArchetypeOx";
import { AutoMovieArchetypePony } from "./AutoMovieArchetypePony";
import type { AutoMovieArchetypeQuadrupedBody } from "./AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedFooting } from "./AutoMovieArchetypeQuadrupedFooting";
import type { AutoMovieArchetypeQuadrupedGait } from "./AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetypeQuadrupedLameness } from "./AutoMovieArchetypeQuadrupedLameness";
import { prepareArchetypeOperation } from "../internal/seeded-parameters/prepareArchetypeOperation";

/**
 * Constructs the quadruped archetype from its recipe.
 *
 * Companion types and species of {@link AutoMovieArchetypeQuadruped.create}.
 *
 * The generic quadruped ride and its contract.
 */
export namespace AutoMovieArchetypeQuadruped {
  /**
   * A four-legged animal of a kind, with its kind's tack: every kind shares one
   * body of the horse's bone vocabulary (`AutoMovieArchetypeQuadrupedBody`) and
   * one ride (`AutoMovieArchetypeQuadruped.ride`), and differs from the others
   * only by its species' data, its proportions, its gaits and its tack.
   *
   * The four equids retain their existing producers and tack. A `dog` is a
   * coarse Husky cohort prototype with required authored mass and optional
   * authored collar. A bare adult domestic cat supplies a level walk. Ox,
   * single-hump camel and Boso sika are coherent coarse cohort references, with
   * identifying parts and optional authored equipment. Source limitations
   * remain with each body/gait owner; fixed cohort means are not measured
   * population variation or complete animal dynamics.
   *
   * @param params The kind, and the kind's own parameters.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The selected animal or the construction findings from its producer.
   */
  export function create(
    params: AutoMovieArchetypeQuadruped.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeQuadruped.Affordance,
    AutoMovieArchetypeQuadruped.Dimension
  > {
    return createQuadrupedArchetype(params, seed);
  }
  /**
   * The animal species `create` builds, each by its own producer.
   *
   * - `horse`, `pony`, `donkey` and `mule`: the equids, which share the horse
   *   tack contract (`EQUIDS`).
   * - `dog`: a coarse Husky cohort prototype with an optional collar.
   * - `cat`: a bare adult domestic cat.
   * - `ox`: a coarse cohort ox with optional equipment.
   * - `camel`: a single-hump camel with optional equipment.
   * - `deer`: a Boso sika deer.
   */
  export type Kind =
    | "horse"
    | "pony"
    | "donkey"
    | "mule"
    | "dog"
    | "cat"
    | "ox"
    | "camel"
    | "deer";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = QUADRUPED_KINDS;

  /** The four existing equids, which share the horse tack contract. */
  export const EQUIDS: readonly ("horse" | "pony" | "donkey" | "mule")[] = [
    "horse",
    "pony",
    "donkey",
    "mule",
  ];

  /**
   * The affordance ids of every kind, each kind building its own subset: the
   * equids' tack contacts, documented on `AutoMovieArchetypeEquine.Affordance`,
   * and the other kinds' equipment contacts, documented on
   * `AutoMovieArchetypeQuadrupedEquipment.Affordance`.
   */
  export type Affordance =
    | AutoMovieArchetypeEquine.Affordance
    | createCohortQuadrupedAffordance;

  /**
   * The free dimensions of every kind: each kind's own, as its producer lists
   * them.
   */
  export type Dimension = AutoMovieArchetypeEquine.Dimension;

  /** The parameters: the kind, and the kind's own parameters. */
  export type IParams =
    | IHorseParams
    | IPonyParams
    | IDonkeyParams
    | IMuleParams
    | IDogParams
    | ICatParams
    | IOxParams
    | ICamelParams
    | IDeerParams;

  /** Parameters for the horse kind. */
  export interface IHorseParams extends AutoMovieArchetypeHorse.IParams {
    /** The animal kind: `horse`. */
    kind: "horse";
  }

  /** Parameters for the pony kind. */
  export interface IPonyParams extends AutoMovieArchetypePony.IParams {
    /** The animal kind: `pony`. */
    kind: "pony";

    /** A pony takes no sex parameter. */
    sex?: never;
  }

  /** Parameters for the donkey kind. */
  export interface IDonkeyParams extends AutoMovieArchetypeEquine.IParams {
    /** The animal kind: `donkey`. */
    kind: "donkey";

    /** A donkey takes no breed parameter. */
    breed?: never;

    /** A donkey takes no sex parameter. */
    sex?: never;
  }

  /** Parameters for the mule kind. */
  export interface IMuleParams extends AutoMovieArchetypeMule.IParams {
    /** The animal kind: `mule`. */
    kind: "mule";

    /** A mule takes no breed parameter. */
    breed?: never;
  }

  /** Parameters for the dog kind. */
  export interface IDogParams extends AutoMovieArchetypeDog.IParams {
    /** The animal kind: `dog`. */
    kind: "dog";
  }

  /** Parameters for the cat kind. */
  export interface ICatParams extends AutoMovieArchetypeCat.IParams {
    /** The animal kind: `cat`. */
    kind: "cat";
  }

  /** Parameters for the ox kind. */
  export interface IOxParams extends AutoMovieArchetypeOx.IParams {
    /** The animal kind: `ox`. */
    kind: "ox";
  }

  /** Parameters for the camel kind. */
  export interface ICamelParams extends AutoMovieArchetypeCamel.IParams {
    /** The animal kind: `camel`. */
    kind: "camel";
  }

  /** Parameters for the deer kind. */
  export interface IDeerParams extends AutoMovieArchetypeDeer.IParams {
    /** The animal kind: `deer`. */
    kind: "deer";
  }

  /** Each kind's producer. */
  export const PRODUCERS: Readonly<IProducers> = {
    horse: AutoMovieArchetypeHorse.create,
    pony: AutoMovieArchetypePony.create,
    donkey: AutoMovieArchetypeDonkey.create,
    mule: AutoMovieArchetypeMule.create,
    dog: AutoMovieArchetypeDog.create,
    cat: AutoMovieArchetypeCat.create,
    ox: AutoMovieArchetypeOx.create,
    camel: AutoMovieArchetypeCamel.create,
    deer: AutoMovieArchetypeDeer.create,
  };

  /**
   * A species: what the shared body and the ride read for an animal of its
   * kind.
   */
  export interface ISpecies {
    /**
     * The producer's name, which the animal's `archetype` carries and refusals
     * name.
     */
    archetype: string;

    /**
     * Producer neutral standing directions, degrees:
     * AutoMovieArchetypeQuadrupedBody.IBody.stance builds the declared form,
     * while pose solvers recover constructed control directions.
     */
    stance: Readonly<IQuadrupedProportionsStance>;

    /** The gaits. */
    table: AutoMovieArchetypeQuadrupedGait.ITable;

    /**
     * What each foot stands on, the kind of its effector in the animal's entity
     * (`AutoMovieArchetypeQuadrupedEntity.of`): `hoof` for an ungulate walking
     * on its hooves, `paw` for an animal walking on its digits' pads.
     */
    foot: "hoof" | "paw";

    /**
     * The part ids the common neck nod carries, the neck and head themselves
     * among them, and tack that need not exist on every animal; only the parts
     * an animal has are carried.
     */
    nodding: readonly string[];

    /**
     * The nodding part ids the head itself carries, such as ears, horns,
     * antlers and a bridle: where the head turns on the neck (a rest's fold,
     * an expression, attention), they turn with the head, and the other
     * nodding accessories, such as a collar, a lead or a yoke, stay on the
     * neck. Every id must also be nodding; none when absent.
     */
    headed?: readonly string[];

    /**
     * The part ids the hindquarters carry, such as an equid harness's crupper,
     * breeching and hip straps: where the hindquarters turn on the trunk, they
     * turn with them. They need not exist on every animal. None may be a bone
     * or nodding; none when absent.
     */
    quartered?: readonly string[];

    /**
     * The contact ids the common neck nod carries; they need not exist on every
     * animal. A contact left out keeps the trunk's carriage, as an equid's held
     * reins do.
     */
    noddingContacts?: readonly string[];

    /**
     * The nodding contact ids the head itself carries, such as a roper's head
     * and horns targets: where the head turns on the neck, they turn with the
     * head, and the other nodding contacts, such as a lead's or a yoke's, stay
     * on the neck. Every id must also be a nodding contact; none when absent.
     */
    headedContacts?: readonly string[];
  }

  /**
   * Equid head-carried vocabulary: neck, head, bridle and the optional
   * nostrils. The ear plates, the jaw and the upper lip are bones of their own,
   * hung from the head (`AutoMovieArchetypeQuadrupedBody.FACE`).
   */
  export const BRIDLED: readonly string[] = EquineNodding;

  /**
   * Each kind's species. Every equid stands at the horse's angles
   * (`AutoMovieArchetypeHorse.STANCE`; no pony's, donkey's or mule's were
   * found) and rides the horse's measured gaits,
   * `AutoMovieArchetypeEquineGait.TABLE`, scaled to its height by dynamic
   * similarity, which Bullimore and Burn 2006 (J Exp Biol 209:455, abstract)
   * found to hold across trotting horses of 86 to 714 kg: relative stride
   * length and duty factor at equal Froude number were not related to body
   * mass. For the donkey and the mule the table is an estimate: no study gives
   * their duty factors, limb phases or transitions.
   */
  export const SPECIES: Readonly<Record<Kind, ISpecies>> =
    QUADRUPED_SPECIES;

  /**
   * What a quadruped's producer publishes with it
   * (`AutoMovieArchetype.record`): its species, and its barrel, which its trunk
   * and hindquarters are generated from.
   */
  export interface IRecord {
    /** The record's kind. */
    kind: "quadruped";

    /** The animal's own species: its stance, gaits and carriage vocabulary. */
    species: ISpecies;

    /**
     * The barrel its trunk and hindquarters are generated from, at rest. A
     * posed sample keeps it while the coat deforms through its display joint.
     */
    barrel: AutoMovieArchetypeQuadrupedBody.IBarrel;

    /** The equid's available display-only breathing transforms. */
    breathing?: IBreathingDisplay;
  }

  /** Parts owned by an equid's breathing layer. */
  export interface IBreathingDisplay {
    /** The coat joint that has no physical solid. */
    readonly ribcage: string;

    /** Nostril part ids whose display scale leaves their rest spheres fixed. */
    readonly nostrils: readonly string[];
  }

  /**
   * The record a quadruped's producer published with it.
   *
   * @param animal The animal, at rest or posed.
   * @returns Its record.
   * @throws {IAutoMovieArchetypeError} When the animal is no quadruped's.
   */
  export function record(animal: ISpeciesAnimal): IRecord {
    return QuadrupedRecord(animal);
  }

  /**
   * The species of an animal, as its producer published it.
   *
   * @param animal The animal.
   * @returns Its species.
   * @throws {IAutoMovieArchetypeError} When the animal is no quadruped's.
   */
  export function species(animal: ISpeciesAnimal): ISpecies {
    return speciesQuadrupedArchetype(animal);
  }

  /**
   * A quadruped going along a trajectory: its root on the path, its trunk rising
   * and falling and its head nodding with the stride, its four limbs stepping
   * in the gait's order, and its gait and lead changing with the speed or as
   * the trajectory's legs name them. Every kind is ridden by this one function,
   * from its species' data (`species`).
   *
   * The stride's timing is the selected declared table's
   * (`AutoMovieArchetypeQuadrupedGait.timing`) at the trajectory's speed and the
   * animal's withers height, shifted by its normalized `tempo`. The source
   * owner distinguishes observed, derived and authored clocks; absolute clocks
   * stay unscaled, otherwise the table's dynamic-similarity assumption is
   * provisional as `AutoMovieArchetypeQuadrupedGait.scale` states. Each foot
   * lands at its phase of the stride, stays planted for the duty factor's share
   * of it while the body passes over, then swings forward, lifted clear of the
   * ground and of any authored pole its hoof crosses, with its carpus or hock
   * folded; a gait that states its swing height by landmark
   * (`IAutoMovieGaitTable.IGait.elevation`) lifts the toe to that point of the
   * cannon. A planted foot stays at its recorded world footprint on level
   * straight and curved legs, including signed backing and gait changes. A
   * route pause holds the hoof clock and emits no new touchdown inside its
   * stationary interval. The ride adds an instant for every landing,
   * `leftForeOn`, `rightHindOn` and so on, which a rider's rising trot or a
   * walker's step beside the animal locks to. The tack rides the trunk, so
   * `frame("seat", seconds)` is the moving support a rider sits on and
   * `frame("hitch", seconds)` the one a cart is drawn from; the species'
   * nodding parts turn with the head.
   *
   * The gait of each stride is the one a trajectory leg names, else the one `gait`
   * names, else the one the speed calls for at the species' change points,
   * going up above a change point by the species' hysteresis and coming down
   * below it by as much, so a speed hovering at the boundary does not flip the
   * gait every stride. A change is decided at the left fore's landing, the
   * stride's start, and takes the next stride: each foot's landing moves from
   * the old gait's phase to the new one's, so a planted foot stays planted, and
   * the ride names `gait:<from>-<to>` there. A leg may name a `lead` for a
   * leaded gait, whose right lead mirrors the left; a change of lead is a
   * flying change, taken the same way and named `lead:<from>-<to>`.
   *
   * A leg's `equineFootwork` names a horse's technique. A lateral figure turns
   * the body off the travel heading, each planted hoof then centred between its
   * neutral points at landing and release; a jump moves the takeoff stride's
   * landings, holds the hoof clock through a ballistic flight and lifts the
   * body over the authored obstacles, naming `jumpApproach`, `jumpTakeoff`
   * (final hind liftoff), `jumpLanding` (first fore landing) and
   * `jumpRecovery`; a baulk names `baulkStop` and `baulkSettle` at its halt.
   *
   * Requested gaits and speeds are admitted before timing is read. Virtual
   * landing clocks use the trajectory boundary's state while their spatial samples
   * remain held by the original plan. An explicit standing departure starts
   * with all four neutral hoof anchors, each releasing for the first gait swing
   * without a virtual pre-roll touchdown. An optional authoring table is
   * admitted and copied before planning; it supplies only this ride's clocks
   * and pose ranges.
   *
   * Limb roots remain fixed in their parent's local frame. Four unchanged foot
   * goals and cylinder/capsule soles constrain one body-root height; the gait's
   * bob is its soft preference, while the horizontal trajectory is kept. The shared
   * generic FK must reproduce every solved origin and endpoint.
   *
   * @param animal The animal, as `AutoMovieArchetypeQuadruped.create` or its
   *   kind's producer builds it.
   * @param route The trajectory its root follows, or a planned trajectory such as a
   *   timed one (`AutoMovieArchetypeTrajectory.timed`), ridden as one leg whose
   *   strides take the gait its speed calls for, or a planned trajectory with
   *   named-gait cues (`AutoMovieArchetypeQuadruped.IRideCued`) whose cued
   *   intervals take the named gait; a leg may name the `gait`, the `lead` and
   *   an equine technique.
   * @param gait The gait of every stride whose leg names none; absent, the
   *   speed chooses it.
   * @param table Optional admitted authoring table, replacing only this ride's
   *   gait data.
   * @returns The ride.
   * The failure reports these input findings. When the animal is no quadruped's, a
   *   supplied table fails AutoMovieArchetypeQuadrupedLocomotion.admit, a gait
   *   is not in the selected table, a requested speed is outside its domain,
   *   the trajectory is malformed, a technique is inadmissible, or its phase
   *   advance exceeds representability/capacity before stride enumeration.
   * @throws {RangeError} For unsupported geometry/carriage or foot goals whose
   *   four fixed chains and body-floor constraint have no common root height.
   */
  export function ride<Affordance extends string, D extends string>(
    animal: AutoMovieArchetype<
      Affordance,
      D | AutoMovieArchetypeQuadrupedBody.Dimension
    >,
    route:
      | AutoMovieArchetypeQuadruped.IRideTrajectory
      | AutoMovieArchetypeTrajectory.IPlan
      | AutoMovieArchetypeQuadruped.IRideCued,
    gait?: AutoMovieArchetypeQuadrupedGait.Gait,
    table?: AutoMovieArchetypeQuadrupedGait.ITable,
  ): AutoMovieArchetype.IAdmission<AutoMovieArchetypeRide.IRide<
    Affordance,
    D | AutoMovieArchetypeQuadrupedBody.Dimension
  >> {
    const prepared = prepareArchetypeOperation(() => rideQuadruped(animal, route, gait, table));
    return prepared.success ? prepared.value : prepared;
  }

  /** A per-sample trunk pitch: degrees, positive nose-down, at a film second. */
  export type RideLean = (seconds: number) => number;

  /**
   * A timed path with named-gait cues over film-second intervals, as a rider's
   * aid asks for a gait.
   */
  export type IRideCued = IQuadrupedTimedCuesCued;

  /** One named-gait cue of a timed path. */
  export type IRideCue = IQuadrupedTimedCuesCue;

  /** A trajectory leg that may name its gait, its lead and an equine technique. */
  export type IRideLeg = AutoMovieArchetypeTrajectory.Leg & {
    /**
     * The gait the leg is taken at, never the table's backward gait, which only
     * backing footwork takes; the speed chooses when absent.
     */
    gait?: AutoMovieArchetypeQuadrupedGait.Gait;
    /** The lead of a leaded gait on the leg; the left when absent. */
    lead?: AutoMovieArchetypeQuadrupedGait.Lead;
    /**
     * Optional film-specific hoof work, lateral figure, jump or baulk on a
     * supported individual equine route.
     */
    equineFootwork?: EquineFootworkTechnique;
  };

  /** A quadruped's trajectory: a trajectory whose legs may name their gait and lead. */
  export interface IRideTrajectory extends Omit<
    AutoMovieArchetypeTrajectory.ITrajectory,
    "legs"
  > {
    /** Begin a zero-speed trajectory with all four neutral hoof anchors. */
    startFromStanding?: true;
    /**
     * Independently authored world landing surfaces and optional pole
     * obstacles.
     */
    footing?: AutoMovieArchetypeQuadrupedFooting.IScene;
    /**
     * A lame limb and its grade, at the walk or trot
     * (`AutoMovieArchetypeQuadrupedLameness`); an unnamed leg's automatic gait
     * is checked as the fastest it could reach.
     */
    lameness?: AutoMovieArchetypeQuadrupedLameness.ILameness;
    /**
     * An optional trunk pitch about the root at each film second, degrees,
     * positive nose-down, such as a draught horse's forward lean into its load;
     * the planted hooves keep their footprints.
     */
    lean?: RideLean;
    /**
     * Lean the body into its bends by the steady-turn balance of speed and
     * curvature (`AutoMovieArchetypeTrajectory.lean`), rolled about its long axis
     * on the floor with the hooves on their footprints, as a lunged horse does;
     * upright when absent.
     */
    leanIn?: true;
    /**
     * Swing the tail about its dock behind the hindquarters, lagging a start,
     * swinging forward at a halt, outward in a turn and under the trunk's bob
     * and the pelvis's turn, then settling, instead of carrying it rigidly with
     * them; rigid when absent.
     */
    tailFollow?: true;
    /** The legs in order, at least one. */
    legs: readonly IRideLeg[];
  }

  /** Each kind's `create` function, the shape of `PRODUCERS`. */
  export interface IProducers {
    /** The horse's producer. */
    horse: typeof AutoMovieArchetypeHorse.create;

    /** The pony's producer. */
    pony: typeof AutoMovieArchetypePony.create;

    /** The donkey's producer. */
    donkey: typeof AutoMovieArchetypeDonkey.create;

    /** The mule's producer. */
    mule: typeof AutoMovieArchetypeMule.create;

    /** The dog's producer. */
    dog: typeof AutoMovieArchetypeDog.create;

    /** The cat's producer. */
    cat: typeof AutoMovieArchetypeCat.create;

    /** The ox's producer. */
    ox: typeof AutoMovieArchetypeOx.create;

    /** The camel's producer. */
    camel: typeof AutoMovieArchetypeCamel.create;

    /** The deer's producer. */
    deer: typeof AutoMovieArchetypeDeer.create;
  }

  /** The `animal` argument of `record` and `species`. */
  export interface ISpeciesAnimal {
    /** The producer's name the animal carries. */
    archetype: string;

    /** The record its producer published, a quadruped's for a quadruped. */
    record?: IAutoMovieArchetypeRecord;
  }
}
