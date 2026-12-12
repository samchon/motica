import type {
  IAutoMovieHumanSourceRealization,
  IAutoMovieHumanWalkPart,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanWalkPartCreate } from "../internal/construction/walk-part/humanWalkPartCreate";
import { humanWalkPartSource } from "../internal/construction/walk-part/humanWalkPartSource";

/**
 * A part lofted as one walk over a bone chain (a digit over its phalanges, a
 * toe, the arm and palm, the leg): the engine's jointed axis on the chain's
 * joint centres (`IAutoMovieConstructionJointedAxis`, its station the
 * path's arclength) and the site knots along it
 * (`AutoMovieHumanSiteViewPart`), each site placed on a bone by its share
 * from that bone's proximal centre, so a landmark is a share of its own bone
 * and moves with that bone alone.
 *
 * Ends. The walk's first centre is its proximal end, inside the host it
 * merges onto (the palm, the forefoot, the trunk), where the part stays open
 * because the merge trims it; the distal end is either open (continued by the
 * next part's merge) or closed by a G2 dome at the tip
 * (`IAutoMovieViewPart.pole`, the zero knots the operator requires), the
 * tip standing past the last centre by the caller's distance (a fingertip's
 * pulp beyond the distal phalanx's end).
 */
export namespace AutoMovieHumanWalkPart {
  /**
   * Build and loft the walk.
   *
   * @param input The centres, joints, sites and tip.
   * @returns The part, its loft and the diagnostics.
   */
  export function create(
    input: IAutoMovieHumanWalkPart.IInput,
  ): IAutoMovieHumanSourceRealization {
    return humanWalkPartCreate(input);
  }

  /** Prepare the production axis and named source once, without a section or loft. */
  export function source(
    input: IAutoMovieHumanWalkPart.IInput,
  ): IAutoMovieResult<IAutoMovieHumanWalkPart.ISource, IAutoMovieGeometryError, null> {
    return humanWalkPartSource(input);
  }
}
