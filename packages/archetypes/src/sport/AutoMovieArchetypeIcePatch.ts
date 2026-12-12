import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createIcePatchArchetype } from "../internal/sport-implements/createIcePatchArchetype";

/** A level patch of ice with a finite contact surface. */
export namespace AutoMovieArchetypeIcePatch {
  /**
   * Build a rectangular slab centred at the origin. Its upper face lies at
   * local Y=0, its width follows X, and its length follows Z. The slab extends
   * down by its thickness. Place it as a fixed stage prop.
   *
   * @param params The scene identity and optional positive dimensions in metres.
   * @param seed Retained in the model's recipe. Fixed slab dimensions stay exact.
   * @returns The patch and its `surface` affordance, or independent dimension findings.
   */
  export function create(
    params: IParams = {},
    seed?: number,
  ): AutoMovieArchetype.IConstruction<"surface", Dimension> {
    return createIcePatchArchetype(params, seed);
  }

  /** Slab dimensions in metres and its estimated mass in kilograms. */
  export type Dimension = "width" | "length" | "thickness" | "mass";

  /** The rectangular footprint and scene identity. */
  export interface IParams {
    /** Unique scene prop id. */
    id?: string;
    /** Extent along X, 2.4 metres by default. */
    width?: number;
    /** Extent along Z, 4 metres by default. */
    length?: number;
    /** Depth below the stage plane, 0.025 metres by default. */
    thickness?: number;
  }
}
