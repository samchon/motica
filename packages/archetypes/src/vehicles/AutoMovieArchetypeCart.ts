import type {
  IAutoMovieVector3,
  IAutoMovieVehicle,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeBand } from "../core/AutoMovieArchetypeBand";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { AutoMovieArchetypeFriction } from "../core/AutoMovieArchetypeFriction";
import type { AutoMovieArchetypeRide } from "../core/AutoMovieArchetypeRide";
import { AutoMovieArchetypeUnits } from "../core/AutoMovieArchetypeUnits";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { HORSE_BANDS } from "../internal/equine-animation-data/HORSE_BANDS";
import { EQUINE_HARNESS_ESTIMATES } from "../internal/equine-equipment/EQUINE_HARNESS_ESTIMATES";
import { linesCartArchetype } from "../internal/equine-equipment/linesCartArchetype";
import { createCartArchetype } from "../internal/seeded-parameters/createCartArchetype";
import type { ArchetypeTowingSupport } from "../internal/towing-geometry/ArchetypeTowingSupport";
import { towedCartArchetype } from "../internal/towing-geometry/towedCartArchetype";
import { towingCartArchetype } from "../internal/towing-geometry/towingCartArchetype";
import type { ICartCarriage } from "../internal/wheeled-carriages/ICartCarriage";
import type { ICartDimensionRange } from "../internal/wheeled-carriages/ICartDimensionRange";
import type { ICartLimber } from "../internal/wheeled-carriages/ICartLimber";
import type { ICartModels } from "../internal/wheeled-carriages/ICartModels";
import type { ICartRest } from "../internal/wheeled-carriages/ICartRest";
import type { ICartWagon } from "../internal/wheeled-carriages/ICartWagon";
import { spreadCartFigures } from "../internal/wheeled-carriages/spreadCartFigures";
import { AutoMovieArchetypeCarriage } from "./AutoMovieArchetypeCarriage";
import { AutoMovieArchetypeChariot } from "./AutoMovieArchetypeChariot";
import { AutoMovieArchetypeHorseCart } from "./AutoMovieArchetypeHorseCart";
import { AutoMovieArchetypeLimber } from "./AutoMovieArchetypeLimber";
import { AutoMovieArchetypeRickshaw } from "./AutoMovieArchetypeRickshaw";
import { AutoMovieArchetypeShoppingTrolley } from "./AutoMovieArchetypeShoppingTrolley";
import { AutoMovieArchetypeWagon } from "./AutoMovieArchetypeWagon";
import { AutoMovieArchetypeWheelbarrow } from "./AutoMovieArchetypeWheelbarrow";

/** Constructs the cart archetype from its recipe. */
export namespace AutoMovieArchetypeCart {
  /**
   * A wheeled load carrier, pushed by hand or drawn: a shopping trolley, a
   * wheelbarrow, a horse's two-wheeled cart, a runner's rickshaw, a pair's
   * chariot, an artillery limber, a four-wheeled wagon or a closed carriage.
   *
   * The carrier stands on the floor with its front toward `+Z`. A trolley and a
   * wheelbarrow are pushed from behind at `-Z`: a trolley by the one `handle`
   * bar across its back, a wheelbarrow lifted and pushed by its two handles,
   * `leftHandle` on `+X`; `load` is the floor of the basket or the tray. A
   * drawn kind's (rear) axle runs along `X` under the origin, and its
   * `coupling` is where it is drawn from, ahead along `+Z`: a cart's shafts at
   * the horse's tugs, a rickshaw's shafts at the runner's hands, a chariot's, a
   * limber's, a wagon's or a carriage's pole at its end. A wagon's and a
   * carriage's front axle turns on `frontAxle` about its pivot, `wheelbase`
   * ahead of the rear axle, carrying the pole. `AutoMovieArchetypeRide.along`
   * moves a pushed kind along a trajectory, and `AutoMovieArchetypeRide.towed`
   * draws a drawn kind by its `coupling` behind a leader's hitch, a
   * four-wheeler with `front` set to its pivot and `frontAxle`; each road wheel
   * spins on a `knob` the ride turns by the distance covered. A cart drawn by a
   * horse in harness takes its traces and driving lines from `lines`, which the
   * towing ride lays between the two at every second.
   *
   * @param params The kind, its read model and options, and any dimension the
   *   author fixes.
   * @param seed The seed that picks the model and its options and draws every
   *   dimension left free inside its band; absent, the first model and option,
   *   and each dimension the middle of its band.
   * @returns The carrier or independent findings for the catalogue choices and
   *   authored dimensions of its kind.
   */
  export function create(
    params: AutoMovieArchetypeCart.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeCart.Affordance,
    AutoMovieArchetypeCart.Dimension
  > {
    return createCartArchetype(params, seed);
  }

  /** The canonical factories for saved kinds, read after the catalogue loads. */
  export const PRODUCERS = {
    get trolley(): typeof AutoMovieArchetypeShoppingTrolley.create {
      return AutoMovieArchetypeShoppingTrolley.create;
    },
    get wheelbarrow(): typeof AutoMovieArchetypeWheelbarrow.create {
      return AutoMovieArchetypeWheelbarrow.create;
    },
    get cart(): typeof AutoMovieArchetypeHorseCart.create {
      return AutoMovieArchetypeHorseCart.create;
    },
    get rickshaw(): typeof AutoMovieArchetypeRickshaw.create {
      return AutoMovieArchetypeRickshaw.create;
    },
    get chariot(): typeof AutoMovieArchetypeChariot.create {
      return AutoMovieArchetypeChariot.create;
    },
    get limber(): typeof AutoMovieArchetypeLimber.create {
      return AutoMovieArchetypeLimber.create;
    },
    get wagon(): typeof AutoMovieArchetypeWagon.create {
      return AutoMovieArchetypeWagon.create;
    },
    get carriage(): typeof AutoMovieArchetypeCarriage.create {
      return AutoMovieArchetypeCarriage.create;
    },
  } satisfies Readonly<Record<Kind, unknown>>;

  /**
   * The read models by kind, each picked whole; a trolley, a wheelbarrow, a
   * limber and a wagon have none:
   *
   * - `multiUse`, `dennettGig`: a cart's multi-use cart and the Dennett gig.
   * - `edo89210382`, `edo90360001`, `powerhouse245268`: a rickshaw's Edo-Tokyo
   *   Museum 89210382 and 90360001 and the Powerhouse Museum's 245268.
   * - `carter120`, `carter121`, `carter122`, `carter161`, `carter332`,
   *   `carter333`: a chariot's six from the tomb of Tutankhamun, by Carter's
   *   object numbers.
   * - `brewster`, `minerStevens`, `peters`: a carriage's Brewster, Miner and
   *   Stevens, and Peters broughams.
   */
  export type Model =
    | "multiUse"
    | "dennettGig"
    | "edo89210382"
    | "edo90360001"
    | "powerhouse245268"
    | "carter120"
    | "carter121"
    | "carter122"
    | "carter161"
    | "carter332"
    | "carter333"
    | "brewster"
    | "minerStevens"
    | "peters";

  /** A trolley's castors, by their wheels' diameter: 100 or 125 mm. */
  export type Castor = "mm100" | "mm125";

  /**
   * A cart's read shafts, by their length: the multi-use cart's 89.5 or 93.5
   * in.
   */
  export type Shaft = "in89" | "in93";

  /**
   * The kinds of carrier:
   *
   * - `trolley`: a shopping trolley, `AutoMovieArchetypeShoppingTrolley`.
   * - `wheelbarrow`: a wheelbarrow, `AutoMovieArchetypeWheelbarrow`.
   * - `cart`: a horse's two-wheeled cart, `AutoMovieArchetypeHorseCart`.
   * - `rickshaw`: a runner's rickshaw, `AutoMovieArchetypeRickshaw`.
   * - `chariot`: a pair's chariot, `AutoMovieArchetypeChariot`.
   * - `limber`: an artillery limber, `AutoMovieArchetypeLimber`.
   * - `wagon`: a four-wheeled wagon, `AutoMovieArchetypeWagon`.
   * - `carriage`: a closed carriage, `AutoMovieArchetypeCarriage`.
   */
  export type Kind =
    | "trolley"
    | "wheelbarrow"
    | "cart"
    | "rickshaw"
    | "chariot"
    | "limber"
    | "wagon"
    | "carriage";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = [
    "trolley",
    "wheelbarrow",
    "cart",
    "rickshaw",
    "chariot",
    "limber",
    "wagon",
    "carriage",
  ];

  /** Each kind's model name. */
  export const NAMES: Readonly<Record<Kind, string>> = {
    trolley: "shopping trolley",
    wheelbarrow: "wheelbarrow",
    cart: "two-wheeled cart",
    rickshaw: "rickshaw",
    chariot: "chariot",
    limber: "limber",
    wagon: "wagon",
    carriage: "brougham",
  };

  /**
   * What each kind rests on and on what ground, for its body's friction
   * (`AutoMovieArchetypeFriction`): a wheelbarrow's pneumatic tyre on concrete,
   * a wagon's iron tyres on stone. The other kinds' tyres no source read names,
   * so their bodies carry no friction until one does: the trolley's castor
   * treads, the cart's and the carriage's tyres (rubber or iron), the
   * rickshaw's (the Hong Kong rules of 1882 give its tyre's width only), the
   * chariot's (rawhide or wood) and the limber's.
   */
  export const RESTS: Readonly<Record<Kind, IRestsEntry>> = {
    trolley: {},
    wheelbarrow: { rests: "rubber" },
    cart: {},
    rickshaw: {},
    chariot: {},
    limber: {},
    wagon: { rests: "steel", ground: "stone" },
    carriage: {},
  };

  /**
   * The read carriers by kind, each whole, with the options picked on their own
   * axes and the range of horses a cart is made for.
   *
   * - A trolley's castors: Wanzl's EL series rolls on "castor wheels with 100 or
   *   125 mm diameters", not tied to a model, so the castor is its own axis.
   * - A horse's two-wheeled cart: the multi-use cart for 14.2 to 16.3 hh horses, 43
   *   in wheels set 57 in apart hub to hub, its shafts 89.5 or 93.5 in, the
   *   shafts its own axis (https://www.gypsyhorses.com/sales/cart.htm); and the
   *   Dennett gig at York Castle Museum, wheels 4 ft 5 in, its horse not stated
   *   (https://www.thecarriagefoundation.org.uk/item/dennett-gig). A cart made
   *   for a stated range of horses draws its horse's withers height inside that
   *   range where it meets the horse's own band (`ranges`), and with the withers
   *   height fixed only the carts made for it are picked.
   * - A rickshaw: the Edo-Tokyo Museum's 89210382 (102 x 213 x 197 cm, wheels 108
   *   cm; https://www.edohakuarchives.jp/detail-103045.html) and 90360001 (183 x
   *   107 x 198 cm; https://museumcollection.tokyo/en/works/6541188), and the
   *   Powerhouse's 245268 (1350 x 900 x 2150 mm;
   *   https://collection.powerhouse.com.au/object/245268), the longest unlabelled
   *   size taken as the length and the width as the side-to-side one.
   * - A chariot: Carter's six from the tomb of Tutankhamun, Griffith Institute TAA
   *   i.3.8.17
   *   (https://tutankhamun.griffith.ox.ac.uk/scientific-notes/taa-i38-chariots/taa-i3817):
   *   the body's greatest width and height, the floor's depth, the pole and the
   *   wheels. The notes' rows leave cells blank and the transcription collapses
   *   them, so where a row has a gap the column of each later figure is inferred
   *   from its position: the pole of 121, 161 and 332, and 333's wheel, are
   *   inferred. A figure a row lacks is drawn from Crouwel's stated ranges over
   *   the six (`BANDS`).
   * - A carriage: the Brewster brougham of 1893 (H 78.5 in, W 68, L 145.5,
   *   wheelbase 91.5, wheels 36.5 and 48.25 in) and the Miner, Stevens brougham
   *   of 1840-1860 (H 79, W 69, L 153, wheelbase 105, wheels 42 and 50 in) at The
   *   Henry Ford
   *   (https://www.thehenryford.org/collections/explore/artifact/33937,
   *   https://www.thehenryford.org/collections/explore/artifact/7881), and the
   *   Peters bow-fronted double brougham of 1880 at York Castle Museum (H 6 ft 2
   *   in, L 11 ft 7 in, W 5 ft 5 in, wheels 3 ft and 3 ft 8 in;
   *   https://thecarriagefoundation.org.uk/item/bow-fronted-double-brougham); the
   *   smaller wheel is taken as the front.
   */
  export const MODELS: Readonly<ICartModels> = {
    figures: {
      cart: {
        multiUse: {
          wheelDiameter: 43 * AutoMovieArchetypeUnits.INCH,
          track: 57 * AutoMovieArchetypeUnits.INCH,
        },
        dennettGig: { wheelDiameter: 53 * AutoMovieArchetypeUnits.INCH },
      },
      rickshaw: {
        edo89210382: {
          length: 213 * AutoMovieArchetypeUnits.CENTIMETRE,
          width: 102 * AutoMovieArchetypeUnits.CENTIMETRE,
          wheelDiameter: 108 * AutoMovieArchetypeUnits.CENTIMETRE,
        },
        edo90360001: {
          length: 198 * AutoMovieArchetypeUnits.CENTIMETRE,
          width: 107 * AutoMovieArchetypeUnits.CENTIMETRE,
        },
        powerhouse245268: { length: 2.15, width: 0.9 },
      },
      chariot: {
        carter120: {
          floorWidth: 105 * AutoMovieArchetypeUnits.CENTIMETRE,
          railHeight: 78 * AutoMovieArchetypeUnits.CENTIMETRE,
          floorDepth: 46 * AutoMovieArchetypeUnits.CENTIMETRE,
          wheelDiameter: 93 * AutoMovieArchetypeUnits.CENTIMETRE,
        },
        carter121: {
          floorWidth: 100 * AutoMovieArchetypeUnits.CENTIMETRE,
          poleLength: 243 * AutoMovieArchetypeUnits.CENTIMETRE,
          wheelDiameter: 94 * AutoMovieArchetypeUnits.CENTIMETRE,
        },
        carter122: {
          floorWidth: 102 * AutoMovieArchetypeUnits.CENTIMETRE,
          railHeight: 75 * AutoMovieArchetypeUnits.CENTIMETRE,
          floorDepth: 44 * AutoMovieArchetypeUnits.CENTIMETRE,
          poleLength: 256 * AutoMovieArchetypeUnits.CENTIMETRE,
          wheelDiameter: 92 * AutoMovieArchetypeUnits.CENTIMETRE,
        },
        carter161: {
          floorWidth: 107 * AutoMovieArchetypeUnits.CENTIMETRE,
          railHeight: 71 * AutoMovieArchetypeUnits.CENTIMETRE,
          floorDepth: 50 * AutoMovieArchetypeUnits.CENTIMETRE,
          poleLength: 250 * AutoMovieArchetypeUnits.CENTIMETRE,
          wheelDiameter: 97 * AutoMovieArchetypeUnits.CENTIMETRE,
        },
        carter332: {
          poleLength: 260 * AutoMovieArchetypeUnits.CENTIMETRE,
          wheelDiameter: 84 * AutoMovieArchetypeUnits.CENTIMETRE,
        },
        carter333: {
          floorWidth: 96 * AutoMovieArchetypeUnits.CENTIMETRE,
          floorDepth: 38.5 * AutoMovieArchetypeUnits.CENTIMETRE,
          wheelDiameter: 80 * AutoMovieArchetypeUnits.CENTIMETRE,
        },
      },
      carriage: {
        brewster: {
          height: 78.5 * AutoMovieArchetypeUnits.INCH,
          width: 68 * AutoMovieArchetypeUnits.INCH,
          length: 145.5 * AutoMovieArchetypeUnits.INCH,
          wheelbase: 91.5 * AutoMovieArchetypeUnits.INCH,
          frontWheelDiameter: 36.5 * AutoMovieArchetypeUnits.INCH,
          wheelDiameter: 48.25 * AutoMovieArchetypeUnits.INCH,
        },
        minerStevens: {
          height: 79 * AutoMovieArchetypeUnits.INCH,
          width: 69 * AutoMovieArchetypeUnits.INCH,
          length: 153 * AutoMovieArchetypeUnits.INCH,
          wheelbase: 105 * AutoMovieArchetypeUnits.INCH,
          frontWheelDiameter: 42 * AutoMovieArchetypeUnits.INCH,
          wheelDiameter: 50 * AutoMovieArchetypeUnits.INCH,
        },
        peters: {
          height: 74 * AutoMovieArchetypeUnits.INCH,
          width: 65 * AutoMovieArchetypeUnits.INCH,
          length: 139 * AutoMovieArchetypeUnits.INCH,
          frontWheelDiameter: 36 * AutoMovieArchetypeUnits.INCH,
          wheelDiameter: 44 * AutoMovieArchetypeUnits.INCH,
        },
      },
    },
    castors: {
      trolley: {
        mm100: { wheelDiameter: 0.1 },
        mm125: { wheelDiameter: 0.125 },
      },
    },
    shafts: {
      multiUse: {
        in89: { shaftLength: 89.5 * AutoMovieArchetypeUnits.INCH },
        in93: { shaftLength: 93.5 * AutoMovieArchetypeUnits.INCH },
      },
    },
    ranges: {
      multiUse: {
        withersHeight: AutoMovieArchetypeBand.metres(
          Math.max(
            HORSE_BANDS.withersHeight.minimum,
            58 * AutoMovieArchetypeUnits.INCH,
          ),
          Math.min(
            HORSE_BANDS.withersHeight.maximum,
            67 * AutoMovieArchetypeUnits.INCH,
          ),
          `the multi-use cart's 14.2 to 16.3 hh horses, 58 to 67 in at four inches to the hand (https://www.gypsyhorses.com/sales/cart.htm) inside the horse's own band (${HORSE_BANDS.withersHeight.source})`,
        ),
      },
    },
  };

  /**
   * A wheelbarrow handgrip's length, metres: the 130 mm of the Matador M-130-L4
   * data sheet.
   */
  export const GRIP: number = 0.13;
  /**
   * How far a cart's single tree stands ahead of its axle, metres, an estimate
   * no source gives. It sets how far the coupling stands ahead of the axle, so
   * a towing ride reads it.
   */
  export const SINGLE_TREE: number = 0.9;
  /**
   * The rest shape of a cart's driving lines, metres: `elbow`, the height above
   * the seat that each line's held run is laid toward, the mean elbow rest
   * height of ANSUR II's women and men. It shapes the lines at rest only.
   */
  export const REST: Readonly<ICartRest> = {
    elbow: (0.2324 + 0.245) / 2,
  };
  /**
   * A single horse's driving lines' length from the bit, metres: the 14 ft of
   * stock horse lines.
   */
  export const LINES: number = 14 * AutoMovieArchetypeUnits.FOOT;
  /** A single horse's driving line's width, metres: 3/4 in leather reins. */
  export const LINE: number = (3 / 4) * AutoMovieArchetypeUnits.INCH;
  /**
   * A trace's radius, metres: the harness's own strap, a construction estimate
   * that no act reads.
   */
  export const TRACE: number = EQUINE_HARNESS_ESTIMATES.strap;
  /**
   * A rickshaw seat's height above the ground, metres, an estimate no source
   * gives.
   */
  export const RICKSHAW_SEAT: number = 0.9;
  /**
   * How far apart a rickshaw's shafts stand at the runner's hands, centre to
   * centre, metres, an estimate no source gives.
   */
  export const RICKSHAW_SHAFTS: number = 0.55;
  /**
   * A rickshaw seat's width, metres: 21 in, from the Hong Kong public rickshaw
   * rules of 1882.
   */
  export const RICKSHAW_SEAT_WIDTH: number = 21 * AutoMovieArchetypeUnits.INCH;
  /**
   * A rickshaw footboard's distance ahead of the seat, metres: 23 in from the
   * seat to the footboard's front, from the same rules.
   */
  export const RICKSHAW_FOOTBOARD: number = 23 * AutoMovieArchetypeUnits.INCH;
  /**
   * A shaft's radius, metres: a construction estimate no act reads beyond the
   * grip's aperture.
   */
  export const SHAFT_RADIUS: number = 0.025;
  /**
   * A rickshaw shaft's held run at its tip, metres: a hand's breadth, a
   * construction estimate.
   */
  export const RICKSHAW_HOLD: number = 0.12;
  /**
   * A box driver's hands, metres: `apart` between the two rein hand stations
   * and `ahead` of the box's front edge; a construction estimate no source
   * gives.
   */
  export const BOX_HANDS: Readonly<Record<"apart" | "ahead", number>> = {
    apart: 0.2,
    ahead: 0.3,
  };
  /** A wagon body's boards, metres: a construction estimate no act reads. */
  export const BOARD: number = 0.025;

  /**
   * The paints and materials of the drawn carriers' parts, by name: iron, bare
   * wood, the body's paint, the cloth, and the coach's darker paint.
   */
  export const COLORS: Readonly<
    Record<"metal" | "wood" | "paint" | "cloth" | "coachPaint", string>
  > = {
    metal: "#55595f",
    wood: "#8b6a43",
    paint: "#2f4f3f",
    cloth: "#6b2f2f",
    coachPaint: "#2f2f3f",
  };

  /**
   * A limber's frame, measured and derived from The Ordnance Manual (1861), pp.
   * 74 and 77.
   */
  export const LIMBER: Readonly<ICartLimber> = {
    rear: (28.5 - 11.88) * AutoMovieArchetypeUnits.INCH,
    chest: {
      length: 40 * AutoMovieArchetypeUnits.INCH,
      width: 18 * AutoMovieArchetypeUnits.INCH,
      depth: 14.75 * AutoMovieArchetypeUnits.INCH,
    },
    board: 0.025,
    pintle: 28.5 * AutoMovieArchetypeUnits.INCH,
  };
  /**
   * A wagon's places beyond its dimension bands, from the Army's specification
   * where it gives them.
   */
  export const WAGON: Readonly<ICartWagon> = {
    drop: 24 * AutoMovieArchetypeUnits.INCH,
    bed: 0.15,
    lock: 35,
  };
  /** A carriage's places that no museum record gives, each an estimate. */
  export const CARRIAGE: Readonly<ICartCarriage> = {
    hubs: 0.25,
    floor: 0.55,
    seat: 0.4,
    box: 1.6,
    door: { width: 0.6, height: 1.2, swing: 90 },
    pole: 2.8,
    lock: 40,
  };

  /**
   * The affordance ids; a kind lacks the ids of the parts it does not have:
   *
   * - `handle`: a trolley's push bar.
   * - `leftHandle`, `rightHandle`: the trolley's hand stations on its bar or the
   *   wheelbarrow's handgrips on `+X` and `-X`.
   * - `load`: the floor of a trolley's basket or a wheelbarrow's tray.
   * - `coupling`: where a drawn kind is drawn from: the middle between a cart's
   *   shafts at the horse's tugs or a rickshaw's at the runner's hands, or a
   *   chariot's or limber's pole end.
   * - `leftShaft`, `rightShaft`: a rickshaw's shafts where the runner's hands
   *   hold them, on `+X` and `-X`.
   * - `seat`: a cart's or rickshaw's seat, or a limber chest's lid the gunners
   *   ride on, facing forward.
   * - `footboard`: where a seated driver's or passenger's feet rest.
   * - `floor`: a chariot's floor, where its crew stands.
   * - `rim`: the top of a chariot's front siding, held by its crew.
   * - `chest`: a limber chest's lid on its hinge at its rear edge; a positive
   *   travel lifts its front.
   * - `pintle`: a limber's hook at its rear, which takes a gun's trail.
   * - `leftSpin`, `rightSpin`: a two-wheeled drawn kind's road wheels' roll about
   *   the axle, a positive travel rolling them forward.
   * - `frontAxle`: a wagon's or carriage's front axle turning about its pivot
   *   over the axle, positive to the left; the front wheels and drawbar pitch
   *   pivot ride it.
   * - `drawbarPitch`: the front-axle hinge of a four-wheeler's fixed-length pole,
   *   about +X, positive lowering the forward end; coupling rides it. Its ±180
   *   degrees are a principal-angle chart, not a measured working limit.
   * - `frontLeftSpin`, `frontRightSpin`, `rearLeftSpin`, `rearRightSpin`: a
   *   four-wheeled kind's road wheels' roll, the front pair riding
   *   `frontAxle`.
   * - `bed`: a wagon body's floor, inside.
   * - `box`: a carriage driver's seat on the box at its front, facing forward.
   * - `leftLine`, `rightLine`: a cart's driving lines' held runs, each line's
   *   length behind its terret, each frame at the run's middle, the run
   *   pointing forward to the horse's terret; the driver's hands hold anywhere
   *   along it.
   * - `leftLineGrip`, `rightLineGrip`: the modeled driver's hand stations: a
   *   cart's between the terrets and the ends of the lines, a carriage's ahead
   *   of the box, where a team's reins are held.
   * - `leftLineEnd`, `rightLineEnd`: the ends behind the modeled hand stations,
   *   at the full line length measured from the terrets after subtracting the
   *   run forward of them.
   * - `leftDoor`, `rightDoor`: a carriage's doors' hinges at their front edges; a
   *   positive travel swings a door outward. `leftAperture`, `rightAperture`:
   *   the openings behind them, passed through into the carriage.
   */
  export type Affordance =
    | "handle"
    | "leftHandle"
    | "rightHandle"
    | "load"
    | "coupling"
    | "leftShaft"
    | "rightShaft"
    | "seat"
    | "footboard"
    | "floor"
    | "rim"
    | "chest"
    | "pintle"
    | "leftSpin"
    | "rightSpin"
    | "frontAxle"
    | "drawbarPitch"
    | "frontLeftSpin"
    | "frontRightSpin"
    | "rearLeftSpin"
    | "rearRightSpin"
    | "bed"
    | "box"
    | "leftDoor"
    | "rightDoor"
    | "leftAperture"
    | "rightAperture"
    | "leftLine"
    | "rightLine"
    | "leftLineGrip"
    | "rightLineGrip"
    | "leftLineEnd"
    | "rightLineEnd";

  /** Every affordance id, for a caller that reads an id at run time. */
  export const AFFORDANCES: readonly Affordance[] = [
    "handle",
    "leftHandle",
    "rightHandle",
    "load",
    "coupling",
    "leftShaft",
    "rightShaft",
    "seat",
    "footboard",
    "floor",
    "rim",
    "chest",
    "pintle",
    "leftSpin",
    "rightSpin",
    "frontAxle",
    "drawbarPitch",
    "frontLeftSpin",
    "frontRightSpin",
    "rearLeftSpin",
    "rearRightSpin",
    "bed",
    "box",
    "leftDoor",
    "rightDoor",
    "leftAperture",
    "rightAperture",
    "leftLine",
    "rightLine",
    "leftLineGrip",
    "rightLineGrip",
    "leftLineEnd",
    "rightLineEnd",
  ];

  /**
   * The free dimensions, metres unless stated; a kind lacks those of the parts
   * it does not have:
   *
   * - `length`, `width`: a pushed kind's overall size along `+Z` and `+X`; a
   *   rickshaw's overall length, wheels and shafts included, and width; a
   *   limber's frame without wheels or pole; a wagon body's inside length at
   *   its floor and width; a carriage's overall length and width.
   * - `height`: a carriage's overall height.
   * - `bedDepth`: a wagon body's inside depth.
   * - `frontWheelDiameter`: a four-wheeled kind's front wheels; `wheelDiameter`
   *   is then its hind wheels'.
   * - `wheelbase`: a four-wheeled kind's front axle's pivot to its rear axle.
   * - `handleHeight`: a pushed kind's handle above the floor, a wheelbarrow's at
   *   rest.
   * - `handleSpacing`: between a wheelbarrow's two handles.
   * - `gripDiameter`: a pushed kind's handle where the hands hold it.
   * - `wheelDiameter`: a castor or a road wheel.
   * - `track`: between a drawn kind's wheels, centre to centre.
   * - `shaftLength`: a cart's shafts from the tip to the single tree.
   * - `clearance`: a cart's single tree behind the horse's point of buttock,
   *   which sets the shafts' length where they are not read.
   * - `seatHeight`: a cart's seat above the ground.
   * - `gripHeight`: a rickshaw's shafts above the ground where the standing
   *   runner's hands hold them, the hanging wrist's height.
   * - `floorWidth`, `floorDepth`: a chariot floor's width across and depth along
   *   it.
   * - `railHeight`: a chariot's siding above its floor.
   * - `poleLength`: a chariot's pole from the axle to the yoke; a limber's pole
   *   beyond its frame; a wagon's tongue.
   * - `withersHeight`, `girth`: the height at the withers of the horse a cart or
   *   a chariot is sized for, as `AutoMovieArchetypeHorse` draws it, and that
   *   horse's heart girth (`AutoMovieArchetypeHorse.PROFILE`).
   * - `mass`: the empty carrier, kilograms.
   */
  export type Dimension =
    | "length"
    | "width"
    | "handleHeight"
    | "handleSpacing"
    | "gripDiameter"
    | "wheelDiameter"
    | "track"
    | "shaftLength"
    | "clearance"
    | "seatHeight"
    | "gripHeight"
    | "floorWidth"
    | "floorDepth"
    | "railHeight"
    | "poleLength"
    | "withersHeight"
    | "girth"
    | "height"
    | "bedDepth"
    | "frontWheelDiameter"
    | "wheelbase"
    | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = {
    length: "m",
    width: "m",
    handleHeight: "m",
    handleSpacing: "m",
    gripDiameter: "m",
    wheelDiameter: "m",
    track: "m",
    shaftLength: "m",
    clearance: "m",
    seatHeight: "m",
    gripHeight: "m",
    floorWidth: "m",
    floorDepth: "m",
    railHeight: "m",
    poleLength: "m",
    withersHeight: "m",
    girth: "m",
    height: "m",
    bedDepth: "m",
    frontWheelDiameter: "m",
    wheelbase: "m",
    mass: "kg",
  };

  /**
   * The parameters: the kind, its read model and options, and any free
   * dimension the kind has fixed to a value inside its band.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Which carrier. */
    kind: Kind;

    /**
     * Which read model of the kind; drawn from the seed when absent, a cart's
     * among those made for a fixed withers height.
     */
    model?: Model;

    /** Which castors, for a trolley; drawn from the seed when absent. */
    castor?: Castor;

    /**
     * Which read shafts, for a cart whose model offers more than one; drawn
     * from the seed when absent.
     */
    shaft?: Shaft;

    /** The model's id, unique in a scene; `cart` when absent. */
    id?: string;
  }

  /**
   * The source each band's note cites, by the kind it is read for: a shared
   * string, cited by the bands of several kinds.
   */
  export const SOURCES: Readonly<
    Record<
      | "trolley"
      | "barrow"
      | "intro"
      | "multi"
      | "rickshaw"
      | "chariot"
      | "limber"
      | "wagon"
      | "brougham"
      | "wrist",
      string
    >
  > = {
    trolley:
      "Wanzl EL series shopping trolleys (https://www.wanzl.com/en_DE/products/trolleys/shopping-trolleys/various-shopping-trolleys/el-series~p390); the EL 185's 610 x 1150 x 1030 mm from a reseller listing seen only in search results",
    barrow:
      "Matador M-130-L4 wheelbarrow data sheet (https://bati-avenue.com/media/akeneo_connector/media_files/1/0/10868_M_130_L4_EN_Data_sheet_final_1_f9d6.pdf)",
    intro:
      "Bennington Intro 2 Wheeler, the 14.2 to 15.2 hh size: wheels 94 cm, track 137 cm, 110 kg (https://www.benningtoncarriages.co.uk/carriages/starter-carriage/bennington-intro-2-wheeler)",
    multi:
      "a multi-use two-wheeled cart for 14.2 to 16.3 hh horses: wheels 43 in, 57 in hub to hub, shafts 89.5 and 93.5 in (https://www.gypsyhorses.com/sales/cart.htm)",
    rickshaw:
      "the Powerhouse jinrikisha 245268, 1350 x 900 x 2150 mm (https://collection.powerhouse.com.au/object/245268); the Edo-Tokyo Museum rickshaws 89210382 (102 x 213 x 197 cm, wheels 108 cm) and 90360001 (183 x 107 x 198 cm) (https://www.edohakuarchives.jp/detail-103045.html, https://museumcollection.tokyo/en/works/6541188); the Hong Kong public rickshaw rules of 1882, wheels 3 ft 6 in, quoted from The China Mail at https://industrialhistoryhk.org/hong-kong-rickshaw-design/",
    chariot:
      "the six chariots from the tomb of Tutankhamun: J. Crouwel, 'Studying the Six Chariots from the Tomb of Tutankhamun - An Update', Chasing Chariots (Sidestone 2013), pp. 81-82 (https://www.sidestone.com/openaccess/9789088902093.pdf), and Carter's measurements, Griffith Institute TAA i.3.8.17 (https://tutankhamun.griffith.ox.ac.uk/scientific-notes/taa-i38-chariots/taa-i3817)",
    limber:
      "The Ordnance Manual for the Use of the Officers of the United States Army (1861), p. 74, the field carriages' table (https://archive.org/details/cu31924031187887/page/74)",
    wagon:
      "Specifications for Six-Mule United States Army Wagon (Covered), Quartermaster's Department, Specifications for Means of Transportation (1882), pp. 1-7 (https://archive.org/details/specificationsf02deptgoog/page/n13)",
    brougham:
      "the Brewster brougham of 1893 (H 78.5 in, W 68 in, L 145.5 in, wheelbase 91.5 in, wheels 36.5 and 48.25 in) and the Miner, Stevens brougham of 1840-1860 (H 79 in, W 69 in, L 153 in, wheels 42 and 50 in, wheelbase 105 in) at The Henry Ford (https://www.thehenryford.org/collections/explore/artifact/33937, https://www.thehenryford.org/collections/explore/artifact/7881), and the Peters bow-fronted double brougham of 1880 at York Castle Museum (H 6 ft 2 in, L 11 ft 7 in, W 5 ft 5 in, wheels 3 ft and 3 ft 8 in) (https://thecarriagefoundation.org.uk/item/bow-fronted-double-brougham)",
    wrist:
      "the wrist centre's height above the floor, ANSUR II stylion height less 1.5 mm: women's mean 793 mm, men's 846 mm (packages/human/docs/anatomy/skeleton.md, after the ANSUR II working databases)",
  };

  const chariotRail: ICartDimensionRange = spreadCartFigures(MODELS.figures.chariot, "railHeight");
  const carriageWheelbase: ICartDimensionRange = spreadCartFigures(MODELS.figures.carriage, "wheelbase");

  /**
   * The band of each free dimension of a cart, by kind, with the source it was
   * read at, a read model's own figures being `MODELS`'s and not bands. A
   * drawn vehicle sized for a horse draws the horse's withers height from the
   * saddle horse's own band, and a cart takes the girth that height gives the
   * horse, so the cart fits the horse `AutoMovieArchetypeHorse` builds.
   */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = {
    trolley: {
      length: AutoMovieArchetypeBand.metres(1.15, 1.15, SOURCES.trolley, true),
      width: AutoMovieArchetypeBand.metres(0.61, 0.61, SOURCES.trolley, true),
      handleHeight: AutoMovieArchetypeBand.metres(
        35 * AutoMovieArchetypeUnits.INCH,
        1.03,
        `the 35 and 37 in middle push hand heights of the Liberty Mutual tables after Snook and Ciriello 1991 (https://www.gorbel.com/resources/blog/LibertyMutualTables manual materials handling guidelines.pdf) up to the trolley's 1030 mm height (${SOURCES.trolley})`,
        true,
      ),
      handleSpacing: AutoMovieArchetypeBand.metres(
        0.61,
        0.61,
        SOURCES.trolley,
        true,
      ),
      gripDiameter: AutoMovieArchetypeBand.metres(
        0.025,
        0.032,
        "the trolley's handle is a round tube whose diameter its maker does not state; an estimate",
        true,
      ),
      mass: AutoMovieArchetypeBand.of(
        "kg",
        18,
        28,
        AutoMovieArchetypeBand.TYPICAL_MASS,
        true,
      ),
    },
    wheelbarrow: {
      length: AutoMovieArchetypeBand.metres(1.45, 1.45, SOURCES.barrow),
      width: AutoMovieArchetypeBand.metres(0.59, 0.59, SOURCES.barrow),
      handleHeight: AutoMovieArchetypeBand.metres(
        0.62,
        0.645,
        `${SOURCES.barrow}: 620 mm overall height; 645 mm handle height of another model, seen only in search results`,
        true,
      ),
      handleSpacing: AutoMovieArchetypeBand.metres(
        0.59,
        0.595,
        `${SOURCES.barrow}: 590 mm overall width; 595 mm handle spacing of another model, seen only in search results`,
        true,
      ),
      gripDiameter: AutoMovieArchetypeBand.metres(
        0.038,
        0.038,
        `${SOURCES.barrow}: handgrip 38 mm, the column's label being ambiguous`,
        true,
      ),
      wheelDiameter: AutoMovieArchetypeBand.metres(0.4, 0.4, SOURCES.barrow),
      mass: AutoMovieArchetypeBand.of("kg", 18.6, 18.6, SOURCES.barrow),
    },
    cart: {
      track: AutoMovieArchetypeBand.metres(
        1.37,
        spreadCartFigures(MODELS.figures.cart, "track").maximum,
        `${SOURCES.intro}; ${SOURCES.multi}: the read tracks, borrowed by the gig, whose page gives none and whose track no law gives from its wheels (searched: the Carriage Foundation's record)`,
        true,
      ),
      clearance: AutoMovieArchetypeBand.metres(
        8 * AutoMovieArchetypeUnits.INCH,
        20 * AutoMovieArchetypeUnits.INCH,
        'IVC Carriage, Types of Horse Carriage Shafts: "there should be 8-20" of clearance from the horse to the closest part of the vehicle" (https://www.ivccarriage.com/blogs/ivc-carriage/types-of-horse-carriage-shafts)',
      ),
      seatHeight: AutoMovieArchetypeBand.metres(
        51 * AutoMovieArchetypeUnits.INCH,
        51 * AutoMovieArchetypeUnits.INCH,
        "a used Bennington two-wheeler's 51 in seat height, seen only in search results (the listing's page no longer answers)",
        true,
      ),
      withersHeight: HORSE_BANDS.withersHeight,
      mass: AutoMovieArchetypeBand.of(
        "kg",
        90,
        110,
        "the Bennington Intro 2 Wheeler's three sizes, 90, 98 and 110 kg (https://www.benningtoncarriages.co.uk/carriages/starter-carriage/bennington-intro-2-wheeler), borrowed by the multi-use cart and the gig, whose pages give no mass; no law gives a cart's mass from its read figures, its coarse parts' volume overstating its timber and its planks' thicknesses unread",
        true,
      ),
    },
    rickshaw: {
      wheelDiameter: AutoMovieArchetypeBand.metres(
        42 * AutoMovieArchetypeUnits.INCH,
        spreadCartFigures(MODELS.figures.rickshaw, "wheelDiameter").maximum,
        `${SOURCES.rickshaw}: the 1882 rule's and the Edo rickshaw's wheels, borrowed by the records that give none`,
        true,
      ),
      gripHeight: AutoMovieArchetypeBand.metres(0.793, 0.846, SOURCES.wrist),
      mass: AutoMovieArchetypeBand.of(
        "kg",
        40,
        60,
        AutoMovieArchetypeBand.TYPICAL_MASS,
        true,
      ),
    },
    chariot: {
      wheelDiameter: AutoMovieArchetypeBand.metres(0.9, 0.97, SOURCES.chariot),
      track: AutoMovieArchetypeBand.metres(1.57, 1.8, SOURCES.chariot),
      floorWidth: AutoMovieArchetypeBand.metres(0.92, 1.11, SOURCES.chariot),
      floorDepth: AutoMovieArchetypeBand.metres(0.39, 0.54, SOURCES.chariot),
      railHeight: AutoMovieArchetypeBand.metres(
        chariotRail.minimum,
        chariotRail.maximum,
        `${SOURCES.chariot}: Carter's greatest heights of the body, taken from the floor, borrowed by the chariots whose rows give none`,
        true,
      ),
      poleLength: AutoMovieArchetypeBand.metres(2.43, 2.6, SOURCES.chariot),
      withersHeight: HORSE_BANDS.withersHeight,
      mass: AutoMovieArchetypeBand.of(
        "kg",
        24,
        30,
        "the Florence chariot's 24 kg (Decker 1986) and its Hildesheim replica's under 30 kg, H. Koepp-Junk in Chasing Chariots (Sidestone 2013) (https://www.sidestone.com/openaccess/9789088902093.pdf)",
      ),
    },
    limber: {
      wheelDiameter: AutoMovieArchetypeBand.metres(
        57 * AutoMovieArchetypeUnits.INCH,
        57 * AutoMovieArchetypeUnits.INCH,
        `${SOURCES.limber}: height of wheel 57 in, every field carriage's`,
      ),
      track: AutoMovieArchetypeBand.metres(
        60 * AutoMovieArchetypeUnits.INCH,
        60 * AutoMovieArchetypeUnits.INCH,
        `${SOURCES.limber}: track 60 in`,
      ),
      length: AutoMovieArchetypeBand.metres(
        52.85 * AutoMovieArchetypeUnits.INCH,
        52.85 * AutoMovieArchetypeUnits.INCH,
        `${SOURCES.limber}: the limber's length without wheels or pole, 52.85 in`,
      ),
      poleLength: AutoMovieArchetypeBand.metres(
        (161.2 - 52.85) * AutoMovieArchetypeUnits.INCH,
        (161.2 - 52.85) * AutoMovieArchetypeUnits.INCH,
        `${SOURCES.limber}: the pole beyond the frame, the limber's 161.2 in without wheels less its 52.85 in without wheels or pole`,
      ),
      mass: AutoMovieArchetypeBand.of(
        "kg",
        860 * AutoMovieArchetypeUnits.POUND,
        860 * AutoMovieArchetypeUnits.POUND,
        `${SOURCES.limber}: the limber complete without implements, 860 lb`,
      ),
    },
    wagon: {
      frontWheelDiameter: AutoMovieArchetypeBand.metres(
        46 * AutoMovieArchetypeUnits.INCH,
        46 * AutoMovieArchetypeUnits.INCH,
        `${SOURCES.wagon}: front wheels 3 ft 10 in high`,
      ),
      wheelDiameter: AutoMovieArchetypeBand.metres(
        58 * AutoMovieArchetypeUnits.INCH,
        58 * AutoMovieArchetypeUnits.INCH,
        `${SOURCES.wagon}: hind wheels 4 ft 10 in high`,
      ),
      track: AutoMovieArchetypeBand.metres(
        60 * AutoMovieArchetypeUnits.INCH,
        60 * AutoMovieArchetypeUnits.INCH,
        `${SOURCES.wagon}: to track 5 ft from centre to centre of the wheels`,
      ),
      wheelbase: AutoMovieArchetypeBand.metres(
        73 * AutoMovieArchetypeUnits.INCH,
        73 * AutoMovieArchetypeUnits.INCH,
        `${SOURCES.wagon}: the centre of the king-bolt hole to the centre of the back axle-tree, 6 ft 1 in, the king-bolt standing over the front axle`,
      ),
      poleLength: AutoMovieArchetypeBand.metres(
        128 * AutoMovieArchetypeUnits.INCH,
        128 * AutoMovieArchetypeUnits.INCH,
        `${SOURCES.wagon}: the tongue, 10 ft 8 in long`,
      ),
      length: AutoMovieArchetypeBand.metres(
        120 * AutoMovieArchetypeUnits.INCH,
        120 * AutoMovieArchetypeUnits.INCH,
        `${SOURCES.wagon}: the body 10 ft long at the bottom, inside`,
      ),
      width: AutoMovieArchetypeBand.metres(
        42 * AutoMovieArchetypeUnits.INCH,
        42 * AutoMovieArchetypeUnits.INCH,
        `${SOURCES.wagon}: the body 3 ft 6 in wide, inside`,
      ),
      bedDepth: AutoMovieArchetypeBand.metres(
        24 * AutoMovieArchetypeUnits.INCH,
        24 * AutoMovieArchetypeUnits.INCH,
        `${SOURCES.wagon}: the body 2 ft deep, inside`,
      ),
      mass: AutoMovieArchetypeBand.of(
        "kg",
        1950 * AutoMovieArchetypeUnits.POUND,
        1950 * AutoMovieArchetypeUnits.POUND,
        `${SOURCES.wagon}: weight of wagon about 1,950 pounds`,
      ),
    },
    carriage: {
      wheelbase: AutoMovieArchetypeBand.metres(
        carriageWheelbase.minimum,
        carriageWheelbase.maximum,
        `${SOURCES.brougham}: the two read wheelbases, borrowed by the Peters brougham, whose record gives none`,
        true,
      ),
      mass: AutoMovieArchetypeBand.of(
        "kg",
        400,
        600,
        AutoMovieArchetypeBand.TYPICAL_MASS,
        true,
      ),
    },
  };

  /**
   * The cart's declared wheel and pivot support, for the support options of
   * `AutoMovieArchetypeRide.towed`.
   *
   * @param cart A model from `create`, in its neutral steering and drawbar
   *   pose.
   * @returns Independent model-space metre support: one freely pitching wheel
   *   axle, or grounded front/rear axles with the declared drawbar hinge.
   *   Unavailable wheel contacts and misaligned axles are reported together.
   */
  export function towing(
    cart: AutoMovieArchetype<Affordance, Dimension>,
  ): AutoMovieArchetype.IAdmission<ArchetypeTowingSupport<Affordance>> {
    return towingCartArchetype(cart);
  }

  /**
   * The cart's towed sheet, which `AutoMovieMotionVehicle.tow` trails behind
   * the horse, team or vehicle that draws it.
   *
   * A two-wheeled kind pitches about its one axle; a four-wheeled kind turns
   * its front axle on `frontAxle` within that affordance's travel as its lock,
   * and takes up the hitch's height on `drawbarPitch`. Each wheel's radius is
   * its centre's height above the floor the cart stands on.
   *
   * @example
   *   const cart = AutoMovieArchetypeCart.create({ kind: "cart" });
   *   const sheet = AutoMovieArchetypeCart.towed(cart);
   *   // AutoMovieMotionVehicle.tow({ entity, vehicle: sheet, leader, site, from, to })
   *
   * @param cart A drawn kind from `create`, in its neutral steering and drawbar
   *   pose.
   * @returns The towed sheet.
   *   A missing coupling or unusable wheel geometry leaves no sheet.
   */
  export function towed(
    cart: AutoMovieArchetype<Affordance, Dimension>,
  ): AutoMovieArchetype.IAdmission<IAutoMovieVehicle.ITowed<Affordance>> {
    return towedCartArchetype(cart);
  }

  /**
   * The traces and the driving lines between a cart and the horse in harness
   * that draws it, for `AutoMovieArchetypeRide.towed`'s `lines`: a trace from
   * each point of draft at the breast collar's end to its end of the cart's
   * single tree, and a driving line from each bit ring through the neck strap's
   * ring and the saddle's terret to the driver's held run (Harness Stuff: the
   * reins pass from the bit through the rings on the breastplate's neck strap,
   * then the saddle's terrets, to the driver).
   *
   * @param cart A `cart` kind, built for the horse that draws it.
   * @param held Optional reader of the driver's displayed palm on each side at
   *   a film second; each driving line's held run then ends at that palm
   *   instead of its fixed material end.
   * @returns The four lines, the traces first, left before right.
   * The failure reports these input findings. When the cart is not a horse's
   *   two-wheeled cart.
   */
  export function lines(
    cart: AutoMovieArchetype<Affordance, Dimension>,
    held?: Held,
  ): AutoMovieArchetype.IAdmission<AutoMovieArchetypeRide.ILine[]> {
    return linesCartArchetype(cart, held);
  }

  /** A driver's hand side. */
  export type Side = "left" | "right";

  /**
   * A reader of the driver's displayed palm on a side at a film second, world
   * metres, which a driving line's held run ends at.
   */
  export type Held = (side: Side, seconds: number) => IAutoMovieVector3;

  /** What one kind's tyres are and what ground they rest on, a `RESTS` entry. */
  export interface IRestsEntry {
    /** The tyre material the kind rests on; absent when no source names it. */
    rests?: AutoMovieArchetypeFriction.Material;

    /** The ground it rests on; the default ground when absent. */
    ground?: AutoMovieArchetypeFriction.Material;
  }
}
