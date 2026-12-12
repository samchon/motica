import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { STAGE_FENCING_PROP_KINDS } from "../internal/stage-prop-geometry/STAGE_FENCING_PROP_KINDS";
import { STAGE_FENCING_PROP_SABRE_EDGE } from "../internal/stage-prop-geometry/STAGE_FENCING_PROP_SABRE_EDGE";
import type { StageBladeConstructionSpan } from "../internal/stage-prop-geometry/StageBladeConstructionSpan";
import { createStageFencingPropArchetype } from "../internal/stage-prop-geometry/createStageFencingPropArchetype";
import { type AutoMovieArchetypeStageBladeProp } from "./AutoMovieArchetypeStageBladeProp";

/** Public operations for Auto Movie Archetype Stage Fencing Prop. */
export namespace AutoMovieArchetypeStageFencingProp {
  /**
   * Padded fencing stage prop.
   *
   * A round visual guard and capped shaft surround the one-hand grip. The
   * selected profile determines the visible guard and colour. Every profile
   * declares its point; the sabre, which also touches with its blade, declares
   * the edge of its whole blade above the guard.
   *
   * @param params The scene identity and optional display length in metres,
   *   with the chosen fencing silhouette.
   * @param seed Resolves omitted settings.
   * @returns The admitted screen prop or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeStageFencingProp.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStageFencingProp.Affordance,
    AutoMovieArchetypeStageFencingProp.Dimension
  > {
    return createStageFencingPropArchetype(params, seed);
  }

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "length";

  /**
   * The affordance ids. The weapon stands along `+Y` from the handle's end at
   * the origin:
   *
   * - `grip`: the handle from its end, a handle one hand holds in a power grip,
   *   framed at its middle with `+X` up the weapon and `+Y` toward `-Z`; any
   *   turn about it is the same grasp.
   * - `point`: the blade's tip at the weapon's `length`, a working surface whose
   *   `+Y` runs out along the blade, where a touch lands.
   * - `edge`: a sabre's striking edge on the `+Z` side over `SABRE_EDGE`, the
   *   blade above the guard, a ledge whose `+Y` faces out along `+Z`. Only the
   *   sabre builds it.
   */
  export type Affordance = "grip" | "point" | "edge";

  /**
   * The sabre's striking part, as shares of its length from the handle's end:
   * its whole blade above the guard, which a sabre touch may land with (FIE
   * Technical Rules, the sabre's valid hit), taken from the guard's end at
   * 0.2.
   */
  export const SABRE_EDGE: StageBladeConstructionSpan =
    STAGE_FENCING_PROP_SABRE_EDGE;

  /** Accepted profiles sharing this producer's geometry and actor contacts. */
  export const KINDS = STAGE_FENCING_PROP_KINDS;

  /** The selected profile within this form. */
  export type Kind = "foil" | "epee" | "sabre";

  /** The model identity, dimensions and this form's catalogue choices. */
  export interface IParams extends Pick<
    AutoMovieArchetypeStageBladeProp.IParams,
    "id" | "length"
  > {
    /** The profile with the required outline. */
    kind: Kind;
  }
}
