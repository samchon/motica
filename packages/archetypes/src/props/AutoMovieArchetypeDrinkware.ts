import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { DRINKWARE_BANDS } from "../internal/tableware-geometry/DRINKWARE_BANDS";
import { DRINKWARE_BREAKING } from "../internal/tableware-geometry/DRINKWARE_BREAKING";
import { DRINKWARE_KINDS } from "../internal/tableware-geometry/DRINKWARE_KINDS";
import { DRINKWARE_LOOP } from "../internal/tableware-geometry/DRINKWARE_LOOP";
import { DRINKWARE_MODELS } from "../internal/tableware-geometry/DRINKWARE_MODELS";
import { DRINKWARE_UNITS } from "../internal/tableware-geometry/DRINKWARE_UNITS";
import { createDrinkwareArchetype } from "../internal/tableware-geometry/createDrinkwareArchetype";

/** Creates drinking vessels with named grip, rim and opening affordances. */
export namespace AutoMovieArchetypeDrinkware {
  /**
   * Creates a drinking vessel with its contacts on the generated geometry.
   *
   * The vessel stands at the origin with `+Y` up. Choose `body` for a grip on
   * the body and `lip` for the rim on the `+Z` side. A mug or cup adds a hook
   * on the `+X` handle bar. The hook follows the bar centre when the lower stub
   * rests at the base. A wine glass adds a `stem` grip. A bottle adds `neck`
   * and `mouth`. Grip aperture measures the bar or cylinder diameter. On a
   * hook, length measures the clear loop height.
   *
   * The vessel is empty by default. Fill adds the modeled liquid mass in
   * kilograms and selects the composite material. Empty mugs and cups use
   * ceramic, water bottles use plastic, and the other empty vessels use glass.
   *
   * @param params The kind, optional catalogue record, fill and dimensions.
   * @param seed Seed for omitted catalogue choices and band values. Omit it to
   *   use the first applicable record and each band midpoint.
   * @returns The admitted model or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeDrinkware.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeDrinkware.Affordance,
    AutoMovieArchetypeDrinkware.Dimension
  > {
    return createDrinkwareArchetype(params, seed);
  }

  /**
   * A beer bottle's breaking energy, joules, by its fill: "Full bottles broke
   * at 30J impact energy, empty bottles at 40J", standard half-litre beer
   * bottles in a drop tower (Bolliger et al., Are full or empty beer bottles
   * sturdier and does their fracture-threshold suffice to break the human
   * skull?, J. Forensic Leg. Med. 16(3):138-142, 2009, abstract,
   * https://britglass.org.uk/knowledge-base/digital-library-and-information-services/are-full-or-empty-beer-bottles-sturdier-and).
   * These two fill endpoints publish fracture thresholds in the model.
   */
  export const BREAKING: Readonly<Record<number, number>> =
    DRINKWARE_BREAKING;

  /**
   * The kinds of drinking vessel: a `mug`, a `cup`, a tumbler `glass`, a
   * stemmed `wineGlass`, a `beerBottle`, a `waterBottle` and a `wineBottle`.
   */
  export type Kind =
    | "mug"
    | "cup"
    | "glass"
    | "wineGlass"
    | "beerBottle"
    | "waterBottle"
    | "wineBottle";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = DRINKWARE_KINDS;

  /**
   * The affordance ids:
   *
   * - `body`: a power grip round the body, taken from the `-X` side; every kind.
   * - `handle`: the centre of a mug's or a cup's hook bar.
   * - `stem`: a wine glass's stem, pinched.
   * - `neck`: a bottle's neck.
   * - `mouth`: a bottle's opening, a socket facing up.
   * - `lip`: the rim on the `+Z` side, an edge the mouth meets; every kind.
   */
  export type Affordance =
    | "body"
    | "handle"
    | "stem"
    | "neck"
    | "mouth"
    | "lip";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `height`: the rim above the base.
   * - `diameter`: the body's outer diameter.
   * - `handleDiameter`: the thickness of a mug's or a cup's handle bar.
   * - `handleOpening`: the gap between the body and the handle bar, which the
   *   fingers pass through.
   * - `handleLoop`: the loop's inside height between its stubs, which the fingers
   *   pass through side by side.
   * - `stemLength`: the top of a wine glass's stem above its base.
   * - `stemDiameter`: a wine glass's stem.
   * - `baseDiameter`: a wine glass's foot.
   * - `neckDiameter`: a bottle's neck at its finish.
   * - `mass`: the empty vessel, kilograms.
   */
  export type Dimension =
    | "height"
    | "diameter"
    | "handleDiameter"
    | "handleOpening"
    | "handleLoop"
    | "stemLength"
    | "stemDiameter"
    | "baseDiameter"
    | "neckDiameter"
    | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = DRINKWARE_UNITS;

  /**
   * The parameters: the kind, the fill, and any free dimension fixed to a value
   * inside its band.
   */
  export type IParams = {
    [K in Kind]: IKindParams<K>;
  }[Kind];

  /** One kind's parameters, offering only the models that kind reads. */
  export interface IKindParams<K extends Kind> extends Partial<
    Record<Dimension, number>
  > {
    /** Which vessel. */
    kind: K;

    /** A beer bottle's model; drawn from the seed when absent. */
    model?: IKindModels[K];

    /** The model's id, unique in a scene; `drinkware` when absent. */
    id?: string;

    /**
     * Finite fraction of capacity from zero to one, empty by default. Adds one
     * kilogram per litre of modeled contents.
     */
    fill?: number;
  }

  /**
   * A mug's and a cup's handle bands: the loop admitting the women's to the
   * men's two fingers, and the industrial-handle analogue bar, as `BANDS`
   * holds them for both kinds.
   */
  export const LOOP: Readonly<
    Record<
      "handleDiameter" | "handleOpening" | "handleLoop",
      IAutoMovieArchetypeBand
    >
  > = DRINKWARE_LOOP;

  /** A model's read figures, by dimension. */
  export type Figures = Readonly<Partial<Record<Dimension, number>>>;

  /**
   * The read model names each kind selects from in `MODELS`, `never` for a kind
   * without read models.
   */
  export interface IKindModels {
    /** None: a mug has no read models. */
    mug: never;

    /** None: a cup has no read models. */
    cup: never;

    /** None: a glass has no read models. */
    glass: never;

    /** None: a wine glass has no read models. */
    wineGlass: never;

    /**
     * The longneck beer bottles read: O-I's 30416, 30242 and 30001, and Berlin
     * Packaging's Long Neck SE 330 ml.
     */
    beerBottle: "oi30416" | "oi30242" | "oi30001" | "berlinSE330";

    /** None: a water bottle has no read models. */
    waterBottle: never;

    /** None: a wine bottle has no read models. */
    wineBottle: never;
  }

  /**
   * The longneck beer bottles read: O-I's 30416 (30415 the same glass), 30242
   * and 30001, and Berlin Packaging's Long Neck SE 330 ml.
   */
  export type Model = IKindModels[Kind];

  /**
   * Each kind's models whole, the default first, height, body diameter and
   * mass: O-I's 30416 222.9 x 60.9 mm and 205 g, 30242 222.4 x 60.4 mm and 285
   * g, 30001 209 x 61.3 mm and 210 g (O-I Beer and Cider Bottle Selection 2017,
   * pp. 5-6,
   * https://brewersguild.org.nz/wp-content/uploads/2024/04/2017-O-I-Glass-Guide-Beer-Cider-Bottle-Selection.pdf),
   * and Berlin's 226.5 x 60.4 mm and 220 g
   * (https://berlinpackaging.eu/en-international/products/long-neck-se-330ml-cr-26-flint).
   */
  export const MODELS: Readonly<{
    [K in Kind]?: Readonly<Record<IKindModels[K], Figures>>;
  }> = DRINKWARE_MODELS;

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = DRINKWARE_BANDS;
}
