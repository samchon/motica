import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { GroomingPropDrawModel } from "../internal/handheld-accessories/GroomingPropDrawModel";
import { createSqueezeTubeArchetype } from "../internal/handheld-accessories/createSqueezeTubeArchetype";

/** Constructs an Alltub squeeze tube with a body grip and rotating cap. */
export namespace AutoMovieArchetypeSqueezeTube {
  /**
   * Build a squeeze tube laid along `+Z` with its base end at Z zero.
   *
   * The final 0.015 metres are the cap. Its control turns that part around the
   * nozzle axis through 720 degrees. The dispensing frame is fixed at the tube's
   * far end.
   *
   * @param params Optional scene ID, Alltub diameter model, compatible finite
   *   length in metres and mass in kilograms.
   * @param seed Numeric seed for omitted values. Without it the model is
   *   `alltub13_5`, 0.0135 metres across and 0.1025 metres long.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeSqueezeTube.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeSqueezeTube.Affordance,
    AutoMovieArchetypeSqueezeTube.Dimension
  > {
    return createSqueezeTubeArchetype(params, seed);
  }

  /* The contacts and dimensions of {@link AutoMovieArchetypeSqueezeTube}. */
  /** Optional ID, Alltub diameter choice, and otherwise drawn length and mass. */
  export interface IParams {
    /** Scene object ID, defaulting to `careItem`. */
    id?: string;
    /** Finite length in metres within the selected diameter's length band. */
    length?: number;
    /** Finite mass in kilograms within the tube band. */
    mass?: number;
    /** Selects one Alltub diameter. Without a model or seed, uses `alltub13_5`. */
    model?: Exclude<GroomingPropDrawModel, "edwinJagger" | "gilletteMach3">;
  }

  /** Round body `grip`, two-turn `cap` control and fixed axial nozzle `face`. */
  export type Affordance = "cap" | "face" | "grip";

  /**
   * Overall Z length and tube diameter as `width`, in metres. Mass is in
   * kilograms.
   */
  export type Dimension = "length" | "mass" | "width";
}
