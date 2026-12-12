import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanTrunkChains,
  IAutoMovieHumanTrunkSolution,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanTrunkChainsBuild } from "../internal/trunk/trunk-chains/humanTrunkChainsBuild";

/**
 * The trunk's two chains from a solved trunk: `trunk` from the crotch ring to
 * the axilla vault and `upper` from the vault to the neck's bottom ring.
 *
 * One family of rows runs over both chains (`AutoMovieHumanTrunkRows`, every
 * landmark a row of its own). The vault is a branch: the shoulders' ring there
 * is the parent the arm and the torso part from (the event `upper` down), so
 * the two chains hold two rings at the vault's height. The trunk's top ring is
 * the torso's (`AutoMovieHumanTrunkRing`), crossing the armpit as the bridge
 * between its two arcs; the shoulders' bottom ring is the torso's with the
 * arm's arc between the axillary guides at its full crease
 * (`AutoMovieHumanShoulderRing`), the arm's top ring.
 *
 * Each chain's derivatives are the natural spline's through the rows of both
 * chains, each chain reading its own ring at the vault and the neighbour's
 * rings beyond it: below the vault both read the torso, above it the trunk
 * reads the shoulders' wall without the arm (`AutoMovieHumanShoulderRing.wall`)
 * and the shoulders their own ring. A control whose value is the same in both
 * families has the same spline in both, so wherever the arm's arc leaves the
 * ring unchanged the surface is C2 across the vault. The top row is the
 * neck's bottom layer copied with its slopes and curvatures (rule J3), so the
 * shoulders arrive at the neck with the neck's own jets.
 *
 * The trunk's features are relief windows over the same chart on both
 * chains, so a feature that reaches the vault, such as the breast's upper
 * pole, runs on across it.
 */
export namespace AutoMovieHumanTrunkChains {
  /**
   * The chains.
   *
   * @param solution The solved trunk.
   * @param sampling The chains' ring sampling.
   * @returns `trunk` and `upper`, bottom first.
   */
  export function build(
    solution: IAutoMovieHumanTrunkSolution,
    sampling: IAutoMovieHumanTrunkChains.ISampling,
  ): IAutoMovieResult<IAutoMovieHumanTrunkChains.IChains, IAutoMovieGeometryError, null> {
    return humanTrunkChainsBuild(solution, sampling);
  }
}
