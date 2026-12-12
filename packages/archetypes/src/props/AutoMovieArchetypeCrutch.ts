import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { CRUTCH_BANDS } from "../internal/handheld-accessories/CRUTCH_BANDS";
import { createCrutchArchetype } from "../internal/handheld-accessories/createCrutchArchetype";

/** Constructs the crutch archetype from its recipe. */
export namespace AutoMovieArchetypeCrutch {
  /**
   * A single digital forearm crutch with an open half cuff, a handle along `+Z`
   * and a base that stands at the origin. The grip is on the handle's axis and
   * the tip is on the real bottom face with its local `+Y` pointing down.
   *
   * @param params The scene identifier and optional floor-to-grip height in
   *   metres.
   * @param seed Draws the floor-to-grip height when it is omitted. Without a
   *   seed, use the midpoint of the recorded range.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeCrutch.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeCrutch.Affordance,
    AutoMovieArchetypeCrutch.Dimension
  > {
    return createCrutchArchetype(params, seed);
  }

  /* The crutch's settings and local contacts. */
  /**
   * The affordance ids. The crutch stands on its base at the origin with its
   * handle reaching along `+Z`:
   *
   * - `grip`: the handle at the floor-to-grip `height`, 4.25 in long, a handle
   *   one hand bears on in a power grip round its 1.5 in. Its frame sits at the
   *   handle's middle with `+Y` up and `+X` along `+Z`; any turn about it is
   *   the same grasp.
   * - `tip`: the base's bottom face at the origin, the floor contact, a surface
   *   whose `+Y` points down.
   */
  export type Affordance = "grip" | "tip";

  /** Vertical distance from the floor to the handle axis, in metres. */
  export type Dimension = "height";

  /** Parameters for one forearm crutch. */
  export interface IParams {
    /** Stable scene identifier. Defaults to `crutch`. */
    id?: string;

    /** Floor-to-grip height in metres. Drawn when omitted. */
    height?: number;
  }

  /** The measured adjustment envelope of the selected object. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    CRUTCH_BANDS;
}
