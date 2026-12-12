import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { HandToolDrawModel } from "../internal/hand-tool-geometry/HandToolDrawModel";
import { createTableKnifeArchetype } from "../internal/hand-tool-geometry/createTableKnifeArchetype";

/**
 * Constructs a table knife proxy with a precision grip and a food-side edge
 * contact.
 */
export namespace AutoMovieArchetypeTableKnife {
  /**
   * Build a table knife with its butt at the origin and blade toward `+Y`.
   *
   * @param params Optional scene ID, finite 0.006 to 0.013 metre grip diameter
   *   and an Eichenlaub or Robert Welch model. ID defaults to `tool`.
   * @param seed Numeric seed for the omitted model and grip diameter. The
   *   default is Eichenlaub at 0.225 metres long with a 0.0095 metre grip.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeTableKnife.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeTableKnife.Affordance,
    AutoMovieArchetypeTableKnife.Dimension
  > {
    return createTableKnifeArchetype(params, seed);
  }

  /* The authorable settings, contacts and dimensions of {@link AutoMovieArchetypeTableKnife}. */
  /** The precision handle `grip` and positive-Z blade-edge `face`. */
  export type Affordance = "face" | "grip";

  /**
   * Length and blade length follow Y. Blade width spans Z from spine to edge.
   * The handle diameter and blade measurements use metres and the model's mass
   * uses kilograms.
   */
  export type Dimension =
    | "blade"
    | "bladeWidth"
    | "gripDiameter"
    | "length"
    | "mass";

  /** Optional identity, grip diameter and a complete manufacturer's knife model. */
  export interface IParams {
    /** Scene object ID, defaulting to `tool`. */
    id?: string;
    /** Finite handle diameter in metres within the 0.006 to 0.013 band. */
    gripDiameter?: number;
    /**
     * Selects `eichenlaub` or `robertWelch`. Omit it and the seed for
     * `eichenlaub`.
     */
    model?: HandToolDrawModel;
  }
}
