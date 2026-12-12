import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { PourVesselAffordance } from "../internal/container-geometry/PourVesselAffordance";
import type { PourVesselDimension } from "../internal/container-geometry/PourVesselDimension";
import { createPourVesselArchetype } from "../internal/container-geometry/createPourVesselArchetype";

/** Constructs the pour vessel archetype from its recipe. */
export namespace AutoMovieArchetypePourVessel {
  /**
   * Build a rigid, empty ceramic serving cup or pouring pitcher. Both stand at
   * the base centre with +Y up and a loop handle on the -Z side. The upward
   * `mouth` socket lies at the centre of the open rim. The cup's `lip` is on the
   * +Z inner rim, and the pitcher's is on its +Z projecting spout.
   *
   * The pitcher uses a tapered open body with a spout opposite its handle, a
   * layout documented on Chesapeake Pottery's tankard pitcher at The Met
   * (https://www.metmuseum.org/art/collection/search/768777). The original stage
   * profile uses the dimensions bracketed by CUP and JUG and modelled wall, floor
   * and loop thicknesses. The motion author supplies liquid separately.
   *
   * @param params Vessel kind, scene id and any fixed dimensions.
   * @param seed Draws remaining dimensions. Omit it to use the band midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypePourVessel.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<PourVesselAffordance, PourVesselDimension> {
    return createPourVesselArchetype(params, seed);
  }

  /* Authoring types for the two rigid serving vessels. */
  /**
   * The serving vessel variants admitted by the factory and listed in the
   * catalogue.
   */
  export const KINDS: readonly Kind[] = ["cup", "pitcher"];

  /** The receiving cup or the pouring pitcher. */
  export type Kind = "cup" | "pitcher";

  /** Select a serving vessel and optionally fix its size and empty mass. */
  export interface IParams {
    /** Which silhouette to construct. */
    kind: Kind;
    /** Unique scene id, defaulting to the producer's id. */
    id?: string;
    /** Vertical distance in metres from the base to the rim. */
    height?: number;
    /** Outside rim diameter in metres across X, excluding the spout. */
    diameter?: number;
    /** Empty vessel mass in kilograms. */
    mass?: number;
  }
}
