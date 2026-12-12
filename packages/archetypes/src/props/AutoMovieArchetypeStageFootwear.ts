import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { STAGE_FOOTWEAR_KINDS } from "../internal/wearable-geometry/STAGE_FOOTWEAR_KINDS";
import { createStageFootwearArchetype } from "../internal/wearable-geometry/createStageFootwearArchetype";

/** Public operations for Auto Movie Archetype Stage Footwear. */
export namespace AutoMovieArchetypeStageFootwear {
  /**
   * An open-footwear stage prop with a clear upper cavity.
   *
   * The model sits on its sole, with +Z toward the toe. It has an independent
   * rear pull grip, a grip on either side of the heel counter (`heelLeft` on
   * its +X side, `heelRight` on its -X side), a rectangular foot opening and a
   * heel seat inside the sole.
   *
   * @param params The form, model identity, and any fixed clearance in metres.
   * @param seed Selects dimensions left unbound by the author.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeStageFootwear.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStageFootwear.Affordance,
    AutoMovieArchetypeStageFootwear.Dimension
  > {
    return createStageFootwearArchetype(params, seed);
  }

  /** The fixed profile identifiers. */
  export const KINDS = STAGE_FOOTWEAR_KINDS;

  /** The selected coarse footwear form. */
  export type Kind = "shoe" | "sock";

  /**
   * The affordance ids. The footwear sits on its sole with the toe toward `+Z`:
   *
   * - `hold`: the pull loop behind the heel, 7 cm above the upper, a 6 cm handle
   *   a hand holds in a power grip round its 26 mm, with `+X` along `X` and
   *   `+Y` pointing back along `-Z`; any turn about it is the same grasp.
   * - `heelLeft`, `heelRight`: the heel counter's rim on `+X` and `-X`, 15 mm
   *   ahead of the heel wall, handles a hand pinches in a precision grip across
   *   the wall to pull the footwear on or off. Each `+Y` points out from the
   *   foot and `+X` points down along the wall, orienting the fingers of the
   *   corresponding hand toward the heel.
   * - `opening`: the open top, an aperture framed at its toe end at the upper's
   *   rim with `+Y` pointing back toward the heel, the clear `width` across and
   *   the clear `length` long, through which the foot goes in.
   * - `wear`: the heel seat on top of the sole, 15 mm ahead of the heel wall, an
   *   unrotated socket where the wearer's heel rests.
   */
  export type Affordance =
    | "hold"
    | "heelLeft"
    | "heelRight"
    | "opening"
    | "wear";

  /** Metres of cavity length, width and height. */
  export type Dimension = "length" | "width" | "height";

  /** Input constraints and optional model identity. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The shape rendered by the scene. */
    kind: Kind;
    /** A stable scene identity. */
    id?: string;
  }
}
