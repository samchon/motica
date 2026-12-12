import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { BOW_BANDS } from "../internal/archery-geometry/BOW_BANDS";
import { createBowArchetype } from "../internal/seeded-parameters/createBowArchetype";
import { BOW_BRACE } from "../internal/stage-prop-geometry/BOW_BRACE";
import { BOW_BRACES } from "../internal/stage-prop-geometry/BOW_BRACES";
import { BOW_CROSSBOW } from "../internal/stage-prop-geometry/BOW_CROSSBOW";
import { BOW_DRAW_LENGTH } from "../internal/stage-prop-geometry/BOW_DRAW_LENGTH";
import { BOW_KOOI } from "../internal/stage-prop-geometry/BOW_KOOI";
import { BOW_MODELS } from "../internal/stage-prop-geometry/BOW_MODELS";
import { BOW_STRING } from "../internal/stage-prop-geometry/BOW_STRING";
import { BOW_UNITS } from "../internal/stage-prop-geometry/BOW_UNITS";
import { BOW_WEIGHTS } from "../internal/stage-prop-geometry/BOW_WEIGHTS";
import { bowLimbs } from "../internal/stage-prop-geometry/bowLimbs";
import { launchSpeedBowArchetype } from "../internal/stage-prop-geometry/launchSpeedBowArchetype";
import { AutoMovieArchetypeStageHandBowProp } from "./AutoMovieArchetypeStageHandBowProp";
import { AutoMovieArchetypeStageStockBowProp } from "./AutoMovieArchetypeStageStockBowProp";

/** Constructs the bow archetype from its recipe. */
export namespace AutoMovieArchetypeBow {
  /**
   * A bow an archer braces, draws and looses: a longbow, an Olympic recurve or
   * a Korean horse bow.
   *
   * It stands braced on its lower tip with its back toward `-Z`, the way an
   * arrow flies, and its string toward `+Z`, the archer's side. Each limb runs
   * straight from the grip at the bow's centre to its nock, hinged at the grip,
   * and the string's two halves run from the limb tips to the nocking point,
   * each a span laid again at every pose. `grip` is the bow's centre, taken
   * from `+Z` in one hand with the stave along `+X`. `string` is the nocking
   * point drawn back along `+Z`, from brace to the kind's draw length from the
   * grip; `upperLimb` and `lowerLimb` follow it, each turned so its tip stays
   * the string's half length from the nocking point, so naming a limb in a
   * state is refused with `string` as its leader. `nock` rides the string,
   * where an arrow's nock sits and the drawing hand takes it; `rest` is the
   * stave's side at the grip, the `nockHeight` below the nocking point
   * (Easton's half inch for a recurve, borrowed and provisional for the
   * others), where the arrow's shaft lies. Its draw force at its stated draw
   * length is a dimension, and `launchSpeed` gives the speed an arrow leaves at
   * for a draw. A longbow's limbs and grip are wood, the approximations' wych
   * elm; it stands on its wooden lower tip, so its body's friction is wood's on
   * concrete. A horse bow is braced its read brace height clear of its grip, a
   * recurve its maker's; their grips are the power grip band applied, and their
   * bow lengths are taken as their lengths nock to nock, a choice the string's
   * place reads; no maker read names their material, so they declare no surface
   * and carry no friction. A crossbow, Payne-Gallwey's sporting crossbow with
   * its cranequin (`CROSSBOW`), lies on its stock along `+Z` from the butt at
   * the origin, its bolt flying `+Z` along the stock's groove: its `string`
   * slides back toward the butt, following its `crank` by the cranequin's
   * thirty turns for the string's travel, so naming the string in a state is
   * refused with `crank` as its leader; its bow's halves follow the string as a
   * bow's limbs do; `grip` and `foreEnd` mark separate hand contacts, `rail`
   * gives the presentation line, `rest` marks the groove, `butt` the stock's
   * end against the shoulder, `trigger` the trigger under the stock and
   * `stirrup` the iron ahead of the fore-end a foot holds down while spanning.
   *
   * @param params The kind, the model and a horse bow's draw weight, and any
   *   dimension the author fixes.
   * @param seed The seed that picks the model and the draw weight left free and
   *   draws every dimension left free inside its band; absent, the first model,
   *   the first draw weight and the middle of each band.
   * @returns The admitted screen prop or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeBow.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeBow.Affordance,
    AutoMovieArchetypeBow.Dimension
  > {
    return createBowArchetype(params, seed);
  }

  /* The bow's companion types, constants, bands and rules. */
  /** The canonical factories for saved kinds, read after the catalogue loads. */
  export const PRODUCERS = {
    get longbow(): typeof AutoMovieArchetypeStageHandBowProp.create {
      return AutoMovieArchetypeStageHandBowProp.create;
    },
    get recurve(): typeof AutoMovieArchetypeStageHandBowProp.create {
      return AutoMovieArchetypeStageHandBowProp.create;
    },
    get horseBow(): typeof AutoMovieArchetypeStageHandBowProp.create {
      return AutoMovieArchetypeStageHandBowProp.create;
    },
    get crossbow(): typeof AutoMovieArchetypeStageStockBowProp.create {
      return AutoMovieArchetypeStageStockBowProp.create;
    },
  } satisfies Readonly<Record<Kind, unknown>>;

  /**
   * The kinds:
   *
   * - `longbow`: a longbow, after the Mary Rose bow X1-3's approximations.
   * - `recurve`: an Olympic recurve, after Hoyt's Grand Prix bows.
   * - `horseBow`: a Korean traditional horse bow.
   * - `crossbow`: a crossbow with a stock, a stirrup and a cranequin
   *   (`AutoMovieArchetypeStageStockBowProp`).
   *
   * The hand bows are built by `AutoMovieArchetypeStageHandBowProp`.
   */
  export type Kind = "longbow" | "recurve" | "horseBow" | "crossbow";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = [
    "longbow",
    "recurve",
    "horseBow",
    "crossbow",
  ];

  /**
   * A braced longbow's brace height, belly to string, as a share of its length
   * nock to nock: one twelfth, the brace rule (Glasgow Archers, Brace Height,
   * https://glasgowarchers1948.co.uk/2024/08/23/brace-height/), which gives
   * Ford's "six inches or so for a man's bow" on a six-foot bow (Theory and
   * Practice of Archery,
   * https://gutenberg.org/cache/epub/41643/pg41643-images.html).
   */
  export const BRACE: number = BOW_BRACE;

  /**
   * The string's radius, metres: half the Mary Rose arrow nocks' median 3 mm
   * width, the slot the string fills.
   */
  export const STRING: number = BOW_STRING;
  /**
   * The draw length each kind's draw force is stated at, metres, from the grip
   * to the drawn nock: the longbow approximations' read 30 in, the recurve
   * maker's 28 in rating draw, the horse bows' read 31 in.
   */
  export const DRAW_LENGTH: Readonly<
    Record<Exclude<Kind, "crossbow">, number>
  > = BOW_DRAW_LENGTH;

  /**
   * The affordance ids:
   *
   * - `grip`: the bow's centre, taken from `+Z` with the stave along `+X`; a
   *   crossbow's stock contact beside the trigger.
   * - `string`: the nocking point, drawn back along `+Z` from brace to the
   *   kind's draw length.
   * - `nock`: the nocking point, facing `+Z`, where an arrow's nock sits and
   *   the drawing hand takes the string; it rides `string`.
   * - `rest`: the stave's `-X` side at the grip, square to the string
   *   `nockHeight` below the nocking point, where the arrow's shaft lies.
   * - `upperLimb`, `lowerLimb`: each limb's turn about the grip, following
   *   `string`; a crossbow's bow halves, toward `+X` and `-X`, turning about
   *   its centre.
   * - `foreEnd`, `rail`: a crossbow's supporting hand contact and fixed
   *   forward-facing presentation mark.
   * - `butt`, `trigger`, `stirrup`, `crank`: a crossbow's stock end, its
   *   trigger under the stock, the stirrup ahead of its fore-end, and the
   *   cranequin's crank the string follows.
   */
  export type Affordance =
    | "grip"
    | "string"
    | "nock"
    | "rest"
    | "upperLimb"
    | "lowerLimb"
    | "foreEnd"
    | "rail"
    | "butt"
    | "trigger"
    | "stirrup"
    | "crank";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `length`: nock to nock along the string.
   * - `depth`: the stave's depth at its centre, back to belly, the grip's span.
   * - `brace`: a horse bow's and a recurve's brace height, belly to string; a
   *   longbow's follows its length by `BRACE`.
   * - `draw`: the force holding the string drawn the kind's `DRAW_LENGTH`,
   *   newtons.
   * - `nockHeight`: a hand-drawn bow's nocking point above square to its rest.
   * - `mass`: kilograms.
   */
  export type Dimension =
    | "length"
    | "depth"
    | "brace"
    | "draw"
    | "nockHeight"
    | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = BOW_UNITS;

  /**
   * The read model names each kind selects from in `MODELS`, `never` for a kind
   * without read models.
   */
  export interface IKindModels {
    /** The longbow approximations S1, S2 and S3. */
    longbow: "s1" | "s2" | "s3";

    /** Hoyt's 68 and 70 in recurves on a 25 in Grand Prix riser. */
    recurve: "hoyt68" | "hoyt70";

    /** The Freddie Warrior and Zenith horse bows. */
    horseBow: "warrior" | "zenith";

    /** None: the crossbow has no read models. */
    crossbow: never;
  }

  /**
   * The read models: the longbow approximations S1, S2 and S3, Hoyt's 68 and 70
   * in recurves on a 25 in Grand Prix riser, and the Freddie Warrior and Zenith
   * horse bows.
   */
  export type Model = IKindModels[Kind];

  /** A horse bow's draw weights, its maker's 15 to 60 lb in 5 lb steps. */
  export type Weight =
    | "lb15"
    | "lb20"
    | "lb25"
    | "lb30"
    | "lb35"
    | "lb40"
    | "lb45"
    | "lb50"
    | "lb55"
    | "lb60";

  /**
   * Each kind's models whole, the default first: the longbow approximations'
   * mass and draw at 30 in (Aston and Spencer, pp. 25-26, 29), the recurves'
   * bow lengths (Hoyt, p. 5) and the horse bows' length and mass (Bogentandler,
   * the makers' figures); a bow length is taken as nock to nock.
   */
  export const MODELS: Readonly<{
    [K in Kind]: Readonly<
      Record<IKindModels[K], Readonly<Partial<Record<Dimension, number>>>>
    >;
  }> = BOW_MODELS;

  /**
   * A recurve model's brace band, the maker's for its length on a 25 in Grand
   * Prix riser (Hoyt, p. 15).
   */
  export const BRACES: Readonly<
    Partial<
      Record<
        Model,
        Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>
      >
    >
  > = BOW_BRACES;

  /**
   * A horse bow's draw weights as forces at 31 in, both makers' pages: "15 to
   * 60 lbs in 5 lb steps"; a longbow's draw is its model's.
   */
  export const WEIGHTS: Readonly<
    Partial<
      Record<
        Kind,
        Readonly<Record<Weight, Readonly<Partial<Record<Dimension, number>>>>>
      >
    >
  > = BOW_WEIGHTS;

  /**
   * The parameters: the kind, the model and a horse bow's draw weight, and any
   * free dimension fixed to a value inside its band.
   */
  export type IParams = {
    [K in Kind]: IKindParams<K>;
  }[Kind];

  /** One kind's parameters, offering only the models that kind reads. */
  export interface IKindParams<K extends Kind> extends Partial<
    Record<Dimension, number>
  > {
    /** Which bow. */
    kind: K;

    /** Which of the kind's read models; picked from the seed when absent. */
    model?: IKindModels[K];

    /**
     * A horse bow's draw weight; picked from the seed when absent. Other bows
     * have none.
     */
    weight?: Weight;

    /** The model's id, unique in a scene; `bow` when absent. */
    id?: string;
  }

  /**
   * The band of each free dimension a kind's model and draw weight leave, by
   * kind; a recurve's brace is its model's (`BRACES`).
   */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = BOW_BANDS;

  /**
   * The crossbow's places along its stock and its spanning gear, metres,
   * degrees and ratios, each Payne-Gallwey's (The Crossbow, 1903) unless marked
   * provisional: `stock`, its "Extreme length ... 3 ft." and `fore`, its depth
   * at the fore-end, 3¼ in (p. 93), its taper to the small end's 1¾ in not
   * drawn; `nut`, the nut's centre 14 in from the fore-end (p. 93); `rest`, the
   * string at rest 6 in ahead of the nut's centre (p. 116); `travel`, the
   * string's 5½ in "common distance ... along the stock to the catch of the
   * lock" (p. 134, read at the page image); `turns`, the cranequin's handle
   * "turned round in a complete circle thirty times" for it, and `handle`, that
   * handle's 9 in (p. 134); `axle`, the cranequin's pin "about seven inches
   * behind the catch" (p. 134); `trigger` and `triggerDiameter`, the trigger's
   * handle, "8¼ in. long and ⅜ in. diameter" (p. 98); `release`, the trigger's
   * point going "⅛ in. ... into the notch in the nut" (p. 98), taken as its
   * travel, provisional, since the handle's own travel is unread; `stirrup`,
   * its tread's width, the bow's 1⅝ in at its centre (p. 104); `thickness`, the
   * bow's "½ in." at its centre (p. 101), drawn as the bow's round section and
   * the stirrup's iron. The cranequin's axle direction and the stirrup's height
   * are not read: the axle is taken across the stock and the stirrup ahead of
   * the fore-end at the stock's top, provisional. The sporting crossbow's draw
   * weight is not read, so the crossbow has no `draw` and `launchSpeed` refuses
   * it: Payne-Gallwey states only his siege crossbow's 1,200 lb (p. 14), a
   * crossbow of another class; searched for #3481 without a figure: his
   * sporting types, measured reproductions of sporting and hunting crossbows
   * (makers list munition crossbows only), and German museum and research
   * catalogues of hunting crossbows ("Jagdarmbrust Zuggewicht").
   */
  export const CROSSBOW: Readonly<ICrossbow> = BOW_CROSSBOW;

  /**
   * Reference numbers for the provisional launch model (Kooi, On the Mechanics
   * of the Bow and Arrow, 1983,
   * https://www.bio.vu.nl/thb/users/kooi/thesis.pdf): straight-end KL q=0.407
   * and efficiency=0.765 at arrow mass0.02 kg (p.117; Table4.29,p.161), and
   * modern-recurve B1 q=0.426 (Table2.6,p.46). Native q=A/(F D), with D the
   * full grip-to-nock draw; the energy integral starts at brace H (Kooi1994,
   * Eq3, https://www.bio.vu.nl/thb/users/kooi/kooi94.pdf). This prototype
   * reuses those numbers as authored stroke factors A/(F X), X=D-H, without
   * converting or calibrating their normalization. That reinterpretation, the
   * power-law curve and the borrowed efficiency are provisional for these
   * assets; launchSpeed does not reproduce native q or a measured force-draw
   * curve.
   */
  export const KOOI: Readonly<IKooi> = BOW_KOOI;

  /**
   * Each limb's turn against the string's travel, the table `upperLimb` and
   * `lowerLimb` follow: `bowLimbs`, rows of the travel in metres and the turn
   * in degrees.
   */
  export function limbs(
    half: number,
    brace: number,
    travel: number,
  ): [number, number][] {
    return bowLimbs(half, brace, travel);
  }

  /**
   * The provisional launch speed at a string travel, metres per second:
   * under the explicit stroke-factor reinterpretation
   * documented by KOOI. It refuses an unread draw weight and does not
   * reconstruct a measured force-draw curve.
   */
  export function launchSpeed(
    bow: AutoMovieArchetype<Affordance, Dimension>,
    mass: number,
    travel: number,
  ): number {
    return launchSpeedBowArchetype(bow, mass, travel);
  }

  /** The crossbow's stock places and spanning gear, the shape of `CROSSBOW`. */
  export interface ICrossbow {
    /** The stock's extreme length, metres. */
    stock: number;

    /** The stock's depth at the fore-end, metres. */
    fore: number;

    /** The nut's centre from the fore-end, metres. */
    nut: number;

    /** The string at rest ahead of the nut's centre, metres. */
    rest: number;

    /** The string's travel along the stock to the lock's catch, metres. */
    travel: number;

    /** The cranequin handle's full turns to span the string. */
    turns: number;

    /** The cranequin handle's length, metres. */
    handle: number;

    /** The cranequin's pin behind the catch, metres. */
    axle: number;

    /** The trigger handle's length, metres. */
    trigger: number;

    /** The trigger handle's diameter, metres. */
    triggerDiameter: number;

    /** The trigger point's travel into the nut's notch, metres; provisional. */
    release: number;

    /** The stirrup tread's width, metres. */
    stirrup: number;

    /** The bow's thickness at its centre, metres. */
    thickness: number;
  }

  /** The launch model's borrowed reference numbers, the shape of `KOOI`. */
  export interface IKooi {
    /** The straight-end bow's stroke factor, reused as authored. */
    straight: number;

    /** The modern recurve's stroke factor, reused as authored. */
    recurve: number;

    /** The borrowed launch efficiency, a ratio. */
    efficiency: number;

    /** The arrow mass the efficiency was measured at, kilograms. */
    arrow: number;
  }
}
