import type {
  IAutoMovieVehicle,
  IAutoMovieVehicleHull,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { createBoatArchetype } from "../internal/seeded-parameters/createBoatArchetype";
import { BOAT_RECIPE_BANDS } from "../internal/watercraft-geometry/BOAT_RECIPE_BANDS";
import { BOAT_RECIPE_CANOE } from "../internal/watercraft-geometry/BOAT_RECIPE_CANOE";
import { BOAT_RECIPE_DRAFT } from "../internal/watercraft-geometry/BOAT_RECIPE_DRAFT";
import { BOAT_RECIPE_ESTIMATES } from "../internal/watercraft-geometry/BOAT_RECIPE_ESTIMATES";
import { BOAT_RECIPE_LAUNCH } from "../internal/watercraft-geometry/BOAT_RECIPE_LAUNCH";
import { BOAT_RECIPE_LOCK } from "../internal/watercraft-geometry/BOAT_RECIPE_LOCK";
import { BOAT_RECIPE_RAIL } from "../internal/watercraft-geometry/BOAT_RECIPE_RAIL";
import { BOAT_RECIPE_RATES } from "../internal/watercraft-geometry/BOAT_RECIPE_RATES";
import { BOAT_RECIPE_ROWBOAT } from "../internal/watercraft-geometry/BOAT_RECIPE_ROWBOAT";
import { BOAT_RECIPE_STROKE } from "../internal/watercraft-geometry/BOAT_RECIPE_STROKE";
import { BOAT_RECIPE_THWART } from "../internal/watercraft-geometry/BOAT_RECIPE_THWART";
import { BOAT_RECIPE_TRANSOM } from "../internal/watercraft-geometry/BOAT_RECIPE_TRANSOM";
import { BOAT_RECIPE_UNITS } from "../internal/watercraft-geometry/BOAT_RECIPE_UNITS";
import { BOAT_SLIP } from "../internal/watercraft-geometry/BOAT_SLIP";
import { driveBoatRecipe } from "../internal/watercraft-geometry/driveBoatRecipe";
import { rateBoatRecipe } from "../internal/watercraft-geometry/rateBoatRecipe";
import { vehicleBoatArchetype } from "../internal/watercraft-geometry/vehicleBoatArchetype";
import { AutoMovieArchetypeCanoe } from "./AutoMovieArchetypeCanoe";
import { AutoMovieArchetypePullingBoat } from "./AutoMovieArchetypePullingBoat";
import { AutoMovieArchetypeRowboat } from "./AutoMovieArchetypeRowboat";

/** The canonical producer and authoring contract for boats. */
export namespace AutoMovieArchetypeBoat {
  /**
   * Build the selected open boat and its named contacts.
   *
   * The origin is on the reference waterline at midships, with the bow toward
   * local `+Z`. Canoe thwarts face forward. Rowing thwarts face aft, and the
   * rowboat's `sternSeat` faces forward. The `floor`, `gunwale`, `bow`, and
   * `stern` mark surfaces and edges for standing and boarding. A rowboat has
   * two built-in oars with lock, lift, and hand sites. {@link vehicle} gives the
   * hull and oars that a vehicle law (`AutoMovieMotionVehicle.drive`) floats
   * and rows along a trajectory.
   *
   * @param params Saved boat kind, scene ID, and the applicable catalogue
   *   choices and fixed dimensions. A `launch` uses its dedicated hull.
   * @param seed Chooses omitted catalogue values and draws dimensions. Omit it
   *   to use the first available entries and band midpoints.
   * @returns The hull and its contacts, or independent findings for its
   *   catalogue choices and authored values.
   */
  export function create(
    params: AutoMovieArchetypeBoat.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeBoat.Affordance,
    AutoMovieArchetypeBoat.Dimension
  > {
    return createBoatArchetype(params, seed);
  }

  /** The canonical factories for saved kinds, read after the catalogue loads. */
  export const PRODUCERS = {
    get rowboat(): typeof AutoMovieArchetypeRowboat.create {
      return AutoMovieArchetypeRowboat.create;
    },
    get canoe(): typeof AutoMovieArchetypeCanoe.create {
      return AutoMovieArchetypeCanoe.create;
    },
    get launch(): typeof AutoMovieArchetypePullingBoat.create {
      return AutoMovieArchetypePullingBoat.create;
    },
  } satisfies Readonly<Record<Kind, unknown>>;

  /**
   * The kinds:
   *
   * - `rowboat`: a fixed-seat rowboat with oars, `AutoMovieArchetypeRowboat`.
   * - `canoe`: a tandem canoe, `AutoMovieArchetypeCanoe`.
   * - `launch`: a Navy pulling boat with five thwarts,
   *   `AutoMovieArchetypePullingBoat`.
   */
  export type Kind = "rowboat" | "canoe" | "launch";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["rowboat", "canoe", "launch"];

  /**
   * The gunwale's rail where a boarding hand takes it, metres across: a
   * construction estimate, read by the grasp as the bar's width. Searched for
   * #3497 without a read figure, with the thwart's width below.
   */
  export const RAIL: number = BOAT_RECIPE_RAIL;

  /**
   * A thwart's depth fore and aft, metres: a construction estimate. Searched
   * for #3497 without a read figure: traditional skiff and Whitehall thwart
   * widths; the one plan found (a sea skiff's on Scribd) is garbled past
   * confirming, and forum posts are no measurement.
   */
  export const THWART: number = BOAT_RECIPE_THWART;

  /**
   * A transom's width as a share of the beam: a construction estimate no act
   * reads beyond the stern seat's width.
   */
  export const TRANSOM: number = BOAT_RECIPE_TRANSOM;

  /**
   * The hull's other construction estimates, which no plan read gives (searched
   * for #3497 with `THWART` and `RAIL`) and which the picture shows; `floor`
   * and `seats` also size the surface people stand on and the seats they sit
   * on, so those are provisional:
   *
   * - `bottom`: the bottom board's share of the beam and of the length, and its
   *   thickness in metres.
   * - `floor`: the floorboards' share of the beam and of the length, and their
   *   thickness in metres, laid on the bottom board.
   * - `post`: the stem's and a canoe's sternpost's square section, metres.
   * - `plank`, `transom`: the side panels' and the transom's thickness, metres.
   * - `seat`: a thwart board's thickness, metres.
   * - `ledge`: the bow's and the stern's step along the boat, metres, centred
   *   half of it inside the end.
   * - `seats`: each seat's width as a share of the beam where it stands: a
   *   rowboat's rowing and forward thwarts, a canoe's bow and stern seats, and
   *   a launch's thwarts.
   */
  export const ESTIMATES: Readonly<IEstimates> = BOAT_RECIPE_ESTIMATES;

  /**
   * The oar's pivot above the gunwale, metres, a provisional value: the
   * oarlock's own height, not read; WoodenBoat's oar geometry table measures
   * the freeboard to the lock's bottom only. Searched for #3497 without a
   * figure: Angus's fixed-seat rowing geometry (Small Craft Advisor, 6 February
   * 2023) says only that mounting blocks can raise the oarlocks "a couple of
   * inches" above the gunwales; oarlock makers' listings (Sawyer, NRS, Sea-Dog,
   * Perko) give the shank's length, the horns' opening and the socket's size,
   * not the throat's height above the socket.
   */
  export const LOCK: number = BOAT_RECIPE_LOCK;

  /**
   * A canoe's and a launch's draft, metres, a provisional value each: no source
   * read gives a canoe's (searched for #3497: makers' and dealers'
   * specification pages of Nova Craft, Wenonah, Old Town, Swift and Northstar
   * canoes state length, beam, depth and capacity, not draft; Paddling
   * Magazine's sizing guide gives freeboard under load, not draft); the launch
   * takes the Royal Navy 32 ft cutter's 18 in
   * (https://bmpt.org.uk/pnbpt_historic_boats/32-Ft-Naval-Cutter/index.htm), a
   * boat of its size, since the Peake boat's is not given. A rowboat draws its
   * own band.
   */
  export const DRAFT: Readonly<Record<Kind, number>> = BOAT_RECIPE_DRAFT;

  /**
   * A rowboat's places no source read gives, each provisional: the forward
   * thwart's distance ahead of the rowing thwart, taken as the 32 in a
   * single-banked Navy boat's thwarts stand apart (USNI Proceedings, June
   * 1890), and the stern seat's front edge ahead of the transom. The oarlocks
   * stand amidships. The source to read is a rowboat's plan sheet. Searched for
   * #3497 without a figure: Whitehall plans' stern sheets and thwarts; the plan
   * sellers' pages (Glen-L, Bear Mountain's Ontario Whitehall, Mystic Seaport's
   * Llynholm and livery Whitehalls, Selway-Fisher) list the sheets and the
   * hull's dimensions only.
   */
  export const ROWBOAT: Readonly<IRowboat> = BOAT_RECIPE_ROWBOAT;

  /**
   * A canoe's seats' front edges from its middle, metres, each provisional: the
   * bow seat's 40 in ahead and the stern seat's 50 in astern, the middle of 48
   * to 52 in, as a builder quotes a 16 ft Chestnut Prospector's plans
   * (https://forums.wcha.org/threads/chestnut-prospector-stripper-seats.2027);
   * the source to read is the plans. Searched for #3497 without a maker's
   * figure: the Nova Craft Prospector 16's seat stations; owners' forums give
   * solo seats only, and the tandem rule they quote (the stern seat's front
   * edge as far aft as the bow seat's is forward) is no measurement.
   */
  export const CANOE: Readonly<ICanoe> = BOAT_RECIPE_CANOE;

  /**
   * The launch's thwarts: five, 28 in apart and 7 in below the gunwale, the
   * Peake boat's (USNI Proceedings, June 1890).
   */
  export const LAUNCH: Readonly<ILaunch> = BOAT_RECIPE_LAUNCH;

  /**
   * The affordance ids; a kind lacks the ids of the parts it does not have:
   *
   * - `thwart0` to `thwart4`: the seats across the boat, a rowboat's rowing
   *   thwart first.
   * - `sternSeat`: a rowboat's seat at its stern, facing forward.
   * - `floor`: the floorboards, where people stand.
   * - `gunwale`: the left gunwale amidships, taken while boarding.
   * - `bow`, `stern`: the stem's and the stern's top edges, a canoe's at its
   *   `endHeight`.
   * - `leftOarlock`, `rightOarlock`: a rowboat's oars' turn about the upright
   *   through the oarlock, a positive travel swinging the blade toward the
   *   bow.
   * - `leftOar`, `rightOar`: each oar's lift about the oarlock's pin, riding its
   *   oarlock; a positive travel raises the blade out of the water from its
   *   working depth.
   * - `leftHandle`, `rightHandle`: each oar's handle, riding its oar.
   */
  export type Affordance =
    | "thwart0"
    | "thwart1"
    | "thwart2"
    | "thwart3"
    | "thwart4"
    | "sternSeat"
    | "floor"
    | "gunwale"
    | "bow"
    | "stern"
    | "leftOarlock"
    | "rightOarlock"
    | "leftOar"
    | "rightOar"
    | "leftHandle"
    | "rightHandle";

  /** Every affordance id, for a caller that reads an id at run time. */
  export const AFFORDANCES: readonly Affordance[] = [
    "thwart0",
    "thwart1",
    "thwart2",
    "thwart3",
    "thwart4",
    "sternSeat",
    "floor",
    "gunwale",
    "bow",
    "stern",
    "leftOarlock",
    "rightOarlock",
    "leftOar",
    "rightOar",
    "leftHandle",
    "rightHandle",
  ];

  /**
   * The free dimensions, metres unless stated; a kind lacks those of the parts
   * it does not have:
   *
   * - `length`, `beam`: overall.
   * - `depth`: the hull amidships, bottom to gunwale.
   * - `draft`: a rowboat's bottom below the water.
   * - `endHeight`: a canoe's bow and stern above its bottom.
   * - `seatHeight`: a canoe's seats above its bottom.
   * - `bladeLength`, `bladeWidth`: a rowboat's oar blades.
   * - `mass`: the empty hull, kilograms.
   */
  export type Dimension =
    | "length"
    | "beam"
    | "depth"
    | "draft"
    | "endHeight"
    | "seatHeight"
    | "bladeLength"
    | "bladeWidth"
    | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = BOAT_RECIPE_UNITS;

  /**
   * The read hulls, each picked whole:
   *
   * - `thamesSkiff`, `whitehallSkiff`, `whitehall17`: the rowboats' Thames skiff,
   *   Whitehall skiff and Glen-L 17 ft Whitehall.
   * - `prospector16`, `discovery169`, `spiritII`, `minnesotaII`: the canoes'
   *   Prospector 16, Discovery 169, Spirit II and Minnesota II.
   */
  export type Model =
    | "thamesSkiff"
    | "whitehallSkiff"
    | "whitehall17"
    | "prospector16"
    | "discovery169"
    | "spiritII"
    | "minnesotaII";

  /** A canoe's layups, each with its own read mass. */
  export type Layup =
    | "fiberglass"
    | "tuffStuff"
    | "tuffStuffExpedition"
    | "aramidLite"
    | "blueSteel"
    | "polyethylene"
    | "flexCore"
    | "aramidUltraLight"
    | "superLite"
    | "intekPolyester"
    | "intekCarbon"
    | "intek";

  /**
   * The parameters: the kind, its read hull and a canoe's layup, and any free
   * dimension the kind has fixed to a value inside its band.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Catalogue hull for `rowboat` or `canoe`. The launch uses its own hull. */
    model?: Model;

    /** Layup among the selected canoe hull's options. */
    layup?: Layup;

    /** Saved kind used to select the factory and applicable dimensions. */
    kind: Kind;

    /** The model's id, unique in a scene; `boat` when absent. */
    id?: string;
  }

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = BOAT_RECIPE_BANDS;
  /**
   * The boat's hull and oars as a vehicle law reads them
   * (`AutoMovieMotionVehicle.drive` over the boat's entity, floated on a
   * surface such as `AutoMovieArchetypeSea.surface`).
   *
   * The hull floats on its reference waterline: its support points are the
   * waterline's ends on the centre line and its beam at midships, at the
   * origin's height. A rowboat's oars sweep on their oarlocks and lift on their
   * oars through World Rowing's cycle (2015 media guide glossary, p. 12,
   * https://d2cx26qpfwuhvu.cloudfront.net/worldrowing/wp-content/uploads/2020/12/04181521/GlossaryofRowingTerms_Neutral.pdf):
   * the boat covers `STROKE` metres a stroke, the oars sweep `BoatOars.ARC`,
   * the blade enters over `SLIP.catch` and leaves over `SLIP.finish`, lifts to
   * the water at its drawn touch and clear of it on the recovery, and the drive
   * takes Kleshnev's share of the cycle (`drive`). Its pinned oars do not
   * feather. A canoe and a launch have no oars.
   *
   * @param boat The boat.
   * @returns The boat's vehicle sheet.
   */
  export function vehicle(
    boat: AutoMovieArchetype<Affordance, Dimension>,
  ): IAutoMovieVehicleHull<Affordance> {
    return vehicleBoatArchetype(boat);
  }

  /**
   * The sweep the blade travels entering the water after the catch and leaving
   * it before the finish, degrees: 7.7 and 14.1, the men's single sculls' catch
   * and finish slips below 196 N and 98 N of gate force (Holt et al. 2020,
   * Frontiers in Sports and Active Living 2:589013, Table 1), the source of
   * `BoatOars.ARC`. Those are sliding-seat boats; a fixed thwart's slips no
   * source read gives, so on a rowboat this is a provisional value.
   */
  export const SLIP: Readonly<IAutoMovieVehicle.ISlip> = BOAT_SLIP;

  /**
   * The distance the boat covers each stroke, metres, a provisional value: no
   * source read gives a fixed-seat rowboat's; the source to read is a measured
   * distance per stroke of one, or one boat's speed and stroke rate measured
   * together. Searched for #3497 without a figure: fixed-seat distance per
   * stroke for skiffs, gigs and whalers; Cornish pilot gig stroke rate and
   * speed; Whitehall strokes a minute and knots (only guesses and marketing);
   * Navy whaleboat and cutter pulling drill; Agius et al. 2023, The Kinematics
   * of Fixed-Seat Rowing (Bioengineering 10(7):774), which measures the body
   * only; USNI Proceedings June 1890, Navy Boats, which gives no speed under
   * oars.
   */
  export const STROKE: number = BOAT_RECIPE_STROKE;

  /**
   * The stroke rate's range inside which Kleshnev measured the drive's share,
   * strokes a minute (ISBS 1996, p. 321).
   */
  export const RATES: readonly [number, number] = BOAT_RECIPE_RATES;

  /**
   * The stroke rate at a speed.
   *
   * @param speed The boat's speed, metres per second.
   * @returns Strokes a minute.
   */
  export function rate(speed: number): number {
    return rateBoatRecipe(speed);
  }

  /**
   * The drive's share of the stroke cycle at a stroke rate: Kleshnev's rhythm,
   * 0.84 r + 25.1 percent, the rate held inside the measured range.
   *
   * @param strokes The stroke rate, strokes a minute.
   * @returns The share, 0 to 1.
   */
  export function drive(strokes: number): number {
    return driveBoatRecipe(strokes);
  }

  /** The bottom board's estimated size, `bottom` of `ESTIMATES`. */
  export interface IEstimatesBottom {
    /** The bottom board's width as a share of the beam. */
    beam: number;

    /** The bottom board's length as a share of the hull's length. */
    length: number;

    /** The bottom board's thickness, metres. */
    thickness: number;
  }

  /** The floorboards' estimated size, `floor` of `ESTIMATES`. */
  export interface IEstimatesFloor {
    /** The floorboards' width as a share of the beam. */
    beam: number;

    /** The floorboards' length as a share of the hull's length. */
    length: number;

    /** The floorboards' thickness, metres, laid on the bottom board. */
    thickness: number;
  }

  /** Each seat's estimated width, `seats` of `ESTIMATES`. */
  export interface IEstimatesSeats {
    /** A rowboat's rowing thwart's width as a share of the beam there. */
    rowing: number;

    /** A rowboat's forward thwart's width as a share of the beam there. */
    forward: number;

    /** A canoe's bow seat's width as a share of the beam there. */
    canoeBow: number;

    /** A canoe's stern seat's width as a share of the beam there. */
    canoeStern: number;

    /** A launch's thwarts' width as a share of the beam where each stands. */
    launch: number;
  }

  /** A rowboat's estimated seat places, the shape of `ROWBOAT`. */
  export interface IRowboat {
    /** The forward thwart's distance ahead of the rowing thwart, metres. */
    forward: number;

    /** The stern seat's front edge's distance ahead of the transom, metres. */
    stern: number;
  }

  /** A canoe's seat places, the shape of `CANOE`. */
  export interface ICanoe {
    /** The bow seat's front edge's distance ahead of the middle, metres. */
    bow: number;

    /** The stern seat's front edge's distance astern of the middle, metres. */
    stern: number;
  }

  /** A launch's thwart layout, the shape of `LAUNCH`. */
  export interface ILaunch {
    /** How many thwarts the launch has. */
    thwarts: number;

    /** The distance between neighbouring thwarts, metres. */
    room: number;

    /** How far each thwart stands below the gunwale, metres. */
    below: number;
  }

  /** The hull's estimated construction sizes, the shape of `ESTIMATES`. */
  export interface IEstimates {
    /** The bottom board's shares of the beam and length and its thickness. */
    bottom: Readonly<IEstimatesBottom>;

    /** The floorboards' shares of the beam and length and their thickness. */
    floor: Readonly<IEstimatesFloor>;

    /** The stem's and a canoe's sternpost's square section, metres. */
    post: number;

    /** The side panels' thickness, metres. */
    plank: number;

    /** The transom's thickness, metres. */
    transom: number;

    /** A thwart board's thickness, metres. */
    seat: number;

    /**
     * The bow's and the stern's step along the boat, metres, centred half of it
     * inside the end.
     */
    ledge: number;

    /** Each seat's width as a share of the beam where it stands. */
    seats: Readonly<IEstimatesSeats>;
  }
}
