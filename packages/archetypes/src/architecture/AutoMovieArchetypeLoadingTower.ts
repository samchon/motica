import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { LOADING_TOWER_BANDS } from "../internal/mounted-fixtures/LOADING_TOWER_BANDS";
import { LOADING_TOWER_UNITS } from "../internal/mounted-fixtures/LOADING_TOWER_UNITS";
import { createLoadingTowerArchetype } from "../internal/mounted-fixtures/createLoadingTowerArchetype";

/**
 * Creates a deterministic loading tower fixture and exposes its construction
 * parameters.
 */
export namespace AutoMovieArchetypeLoadingTower {
  /**
   * A fictional timber loading tower with fixed wheel faces and a stage
   * gangway.
   *
   * The scene origin lies at floor level under the middle of the tower. The
   * rear boarding area projects along `-Z`. The upper platform opens through
   * the front doorway onto the level gangway along `+Z`.
   *
   * @param params Dimensions the author fixes, and an optional scene id.
   * @param seed Seed for dimensions left free, or the band midpoints when
   *   absent.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeLoadingTower.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeLoadingTower.Affordance,
    AutoMovieArchetypeLoadingTower.Dimension
  > {
    return createLoadingTowerArchetype(params, seed);
  }

  /* Dimensions and staging contacts of {@link AutoMovieArchetypeLoadingTower}. */
  /**
   * The affordance ids, each an unrotated frame with `+Y` up:
   *
   * - `boarding`: the rear boarding slab's top behind the tower, 0.35 m above the
   *   floor, a surface 0.85 m deep along `-Z` and the doorway's width (56% of
   *   the tower's `width`) across, where performers wait to climb in.
   * - `platform`: the upper floor's top inside the tower at `platformHeight`, a
   *   surface the inside width across and the tower's `depth` deep.
   * - `gangway`: the level gangway's top in front of the doorway at
   *   `platformHeight`, a surface the doorway's width across and `gangwayDepth`
   *   long along `+Z`, where performers cross out.
   * - `door`: the front doorway between the platform and the gangway, an aperture
   *   at the platform's height in the tower's front plane, the doorway's width
   *   across and 2.05 m tall.
   */
  export type Affordance = "boarding" | "platform" | "gangway" | "door";

  /**
   * Shell width along X, shell depth along Z, upper floor above grade, gangway
   * projection from the front, and scenic mass.
   */
  export type Dimension =
    | "width"
    | "depth"
    | "platformHeight"
    | "gangwayDepth"
    | "mass";

  /** Author-fixed dimensions within the scene bands and an optional model id. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Scene-unique model id, defaulting to the producer's name. */
    id?: string;
  }

  /** Model lengths are metres and mass is kilograms. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = LOADING_TOWER_UNITS;

  /** Scene blockout bands, chosen for actor staging and silhouette. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    LOADING_TOWER_BANDS;
}
