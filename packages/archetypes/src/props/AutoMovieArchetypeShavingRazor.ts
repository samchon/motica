import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { GroomingPropDrawModel } from "../internal/handheld-accessories/GroomingPropDrawModel";
import { createShavingRazorArchetype } from "../internal/handheld-accessories/createShavingRazorArchetype";

/** Constructs either Mach3-format razor with a handle grip and upward cartridge. */
export namespace AutoMovieArchetypeShavingRazor {
  /**
   * Build a razor with the handle at Z zero and cartridge toward `+Z`.
   *
   * The handle grip is centred on the shaft. The cartridge's working surface
   * points `+Y` and spans 0.04 by 0.015 metres.
   *
   * @param params Optional scene ID, a recorded model and a finite handle
   *   diameter in metres.
   * @param seed Numeric seed for omitted values. Omit it for the Edwin Jagger
   *   model, 0.129 metres long and 0.087 kilograms.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeShavingRazor.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeShavingRazor.Affordance,
    AutoMovieArchetypeShavingRazor.Dimension
  > {
    return createShavingRazorArchetype(params, seed);
  }

  /* The contacts and dimensions of {@link AutoMovieArchetypeShavingRazor}. */
  /**
   * Optional ID, finite handle diameter and a recorded Edwin Jagger or Gillette
   * model.
   */
  export interface IParams {
    /** Scene object ID, defaulting to `careItem`. */
    id?: string;
    /** Finite handle diameter in metres within the razor's width band. */
    width?: number;
    /**
     * Selects `edwinJagger` or `gilletteMach3`. The first is the seedless
     * default.
     */
    model?: Extract<GroomingPropDrawModel, "edwinJagger" | "gilletteMach3">;
  }

  /** Power `grip` at the handle midpoint and upward cartridge `face`. */
  export type Affordance = "face" | "grip";

  /**
   * Overall Z length and handle diameter as `width`, in metres. Mass is in
   * kilograms.
   */
  export type Dimension = "length" | "mass" | "width";
}
