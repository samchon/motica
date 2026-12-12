import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { TABLEWARE_BANDS } from "../internal/tableware-geometry/TABLEWARE_BANDS";
import { TABLEWARE_MODELS } from "../internal/tableware-geometry/TABLEWARE_MODELS";
import { TABLEWARE_OUTLINE } from "../internal/tableware-geometry/TABLEWARE_OUTLINE";
import { TABLEWARE_UNITS } from "../internal/tableware-geometry/TABLEWARE_UNITS";
import { createTablewareArchetype } from "../internal/tableware-geometry/createTablewareArchetype";

/**
 * Constructs flat ceramic plates, platters and saucers with stacking and
 * carrying contacts.
 */
export namespace AutoMovieArchetypeTableware {
  /**
   * Build a level ceramic plate, platter or saucer with its base at model Y
   * zero.
   *
   * Round forms use a 16-point stacking outline. A platter's rectangular
   * outline has its long side along X. The model uses a level slab across the
   * whole face, including the rim and centre.
   *
   * @param params Shape, optional scene ID, applicable finite fixed values and
   *   a model where the shape uses catalogue figures. The ID defaults to
   *   `tableware`.
   * @param seed Numeric seed for an omitted model or band value. Omit it for
   *   the side plate, 27 cm serving platter or recorded saucer.
   * @returns The admitted model or independent authored input findings.edges and a downward `underside` at its base.

   */
  export function create(
    params: AutoMovieArchetypeTableware.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeTableware.Affordance,
    AutoMovieArchetypeTableware.Dimension
  > {
    return createTablewareArchetype(params, seed);
  }

  /**
   * The kinds:
   *
   * - `plate`: a round plate.
   * - `platter`: a rectangular serving platter.
   * - `saucer`: a round saucer.
   */
  export type Kind = "plate" | "platter" | "saucer";

  /** Admitted shapes in plate, platter and saucer gallery order. */
  export const KINDS: readonly Kind[] = ["plate", "platter", "saucer"];

  /** Vertex count of the inscribed stacking outline for round forms. */
  export const OUTLINE: number = TABLEWARE_OUTLINE;

  /**
   * The affordance ids. The piece rests on its underside at the origin:
   *
   * - `top`: the piece's top at its `height`, an unrotated stack-top whose
   *   footprint is the piece's outline, where food or another piece is set.
   * - `leftRim`, `rightRim`: the edge at the `+X` and `-X` ends at half the
   *   height, handles the fingers pinch from above in a precision grip across
   *   the piece's height. Each frame has `+Y` up and `+X` along the edge; its
   *   two faces make the grasp repeat after half a turn.
   * - `underside`: the bottom at the origin, a surface whose `+Y` points down,
   *   the piece's length along `X` by its width along `Z`, set on a table.
   */
  export type Affordance = "top" | "leftRim" | "rightRim" | "underside";

  /**
   * Geometry in metres and mass in kilograms. Round forms use `diameter`.
   * Platters use `length` along X and `width` along Z. `height` is top Y.
   */
  export type Dimension = "diameter" | "length" | "width" | "height" | "mass";

  /** Unit table shared by plate catalogue figures and the saucer bands. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = TABLEWARE_UNITS;

  /**
   * Shape and optional scene ID, model and applicable finite fixed
   * measurements.
   */
  export type IParams = {
    [K in Kind]: IKindParams<K>;
  }[Kind];

  /** One kind's parameters, offering only the models that kind reads. */
  export interface IKindParams<K extends Kind> extends Partial<
    Record<Dimension, number>
  > {
    /** Selects the body footprint and the applicable measurement table. */
    kind: K;

    /** Catalogue ID for a round plate or platter. A saucer uses its fixed bands. */
    model?: IKindModels[K];

    /** Scene object ID, defaulting to `tableware`. */
    id?: string;
  }

  /** Correlated dimensions and mass of one round plate or platter model. */
  export type Figures = Readonly<Partial<Record<Dimension, number>>>;

  /**
   * The read model names each kind selects from in `MODELS`, `never` for a kind
   * without read models.
   */
  export interface IKindModels {
    /** The round plate models. */
    plate: "sidePlate" | "dinnerPlate" | "joyn27" | "sunnyDay27";

    /** The rectangular serving platter models. */
    platter: "serving27" | "loft34" | "midas33";

    /** None: the saucer has one recorded size. */
    saucer: never;
  }

  /**
   * Round plates `sidePlate`, `dinnerPlate`, `joyn27` and `sunnyDay27`, and
   * platters `serving27`, `loft34` and `midas33`.
   */
  export type Model = IKindModels[Kind];

  /**
   * Whole round-plate and platter measurements. Each row keeps one model's
   * dimensions with its recorded mass. The first entry by shape is the seedless
   * default. IKEA masses use the recorded packed weights.
   *
   * @see https://www.ikea.com/gb/en/p/ikea-365-side-plate-white-90621364/
   * @see https://www.ikea.com/gb/en/p/ikea-365-plate-white-70258949
   * @see https://www.ikea.com/gb/en/p/ikea-365-serving-plate-white-70607364
   * @see https://www.rosenthal.de/en-gb/plate-27-cm-flat/44020-640202-10867.html
   * @see https://thomas-porzellan.de/de-at/speiseteller-27-cm/10850-800001-10227.html
   * @see https://thomas-porzellan.de/fr-fr/plat-34-cm/11900-800001-12734.html
   * @see https://www.rosenthal.de/en-gb/platter-33-cm/10480-408684-12733.html
   */
  export const MODELS: Readonly<{
    [K in Kind]?: Readonly<Record<IKindModels[K], Figures>>;
  }> = TABLEWARE_MODELS;

  /**
   * The saucer's 0.12 metre diameter, 0.014 metre height and 0.106 kilogram
   * mass. Plate and platter use complete catalogue rows.
   */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = TABLEWARE_BANDS;
}
