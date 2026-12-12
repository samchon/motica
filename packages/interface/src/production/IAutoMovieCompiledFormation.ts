import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieCompiledFormationHero } from "./IAutoMovieCompiledFormationHero";
import type { IAutoMovieCompiledFormationLod } from "./IAutoMovieCompiledFormationLod";
import type { IAutoMovieFormationBounds } from "./IAutoMovieFormationBounds";
import type { IAutoMovieFormationChunk } from "./IAutoMovieFormationChunk";
import type { IAutoMovieFormationDesign } from "./IAutoMovieFormationDesign";
import type { IAutoMovieWorldDesign } from "./IAutoMovieWorldDesign";

/**
 * Compact generated formation runtime without a persisted row for every
 * anonymous slot. Bounds and centroid describe placement points;
 * projectionRadius is a separate supplied or fallback estimate used for view
 * tests, not a guaranteed model enclosure.
 */
export interface IAutoMovieCompiledFormation {
  /** Generated formation format. */
  version: 1;

  /** Stable formation design id. */
  id: string;

  /** Exact designed slot count. */
  count: number;

  /** Count remaining in instance batches after hero exclusion. */
  anonymousCount: number;

  /** Model group id the formation design names for every member. */
  model: string;

  /** Exact compact layout algorithm and parameters. */
  layout: IAutoMovieFormationDesign["layout"];

  /** Authored block layouts and their placement when the design uses blocks. */
  blocks?: IAutoMovieFormationDesign["blocks"];

  /** World-space origin. */
  anchor: IAutoMovieVector3;

  /**
   * World terrain under this formation, snapshotted at compile time.
   *
   * A member's height is the ground under that member, so the ground has to
   * travel with the formation: the viewer and the source oracle regenerate slot
   * heights from this snapshot without consulting mutable world design, exactly
   * as a compiled instance set carries the route it follows. Only the surfaces
   * whose extent reaches the formation's own footprint are kept, and their
   * declared order is preserved because the first surface containing a point is
   * the one a member stands on. Empty when the world declared no terrain under
   * the unit, which places every member at the anchor's height.
   */
  ground: IAutoMovieWorldDesign["surfaces"];

  /** World-space base heading in degrees. */
  facingDeg: number;

  /** Full safe-integer design seed. */
  seed: number;

  /** Bounds of all slot placement points, before member-radius expansion. */
  bounds: IAutoMovieFormationBounds;

  /** Binary64 running-mean centroid of all generated slot positions. */
  centroid: IAutoMovieVector3;

  /**
   * Unscaled member-radius estimate in metres for LOD projection: maximum
   * applicable tier estimate, base then 0.5m fallback, with a 0.01m floor. Root
   * centering and geometry coverage depend on the supplied producer.
   */
  projectionRadius: number;

  /** Bounded independently regenerable slot ranges. */
  chunks: IAutoMovieFormationChunk[];

  /** Explicit hero promotions, ordered by slot. */
  heroes: IAutoMovieCompiledFormationHero[];

  /** Ordered automatic LOD representations. */
  lod: IAutoMovieCompiledFormationLod[];

  /**
   * Deterministic per-slot phase generator contract.
   *
   * Phase is where in its cycle one member stands, never how fast that cycle
   * runs: cadence follows the ground a member's own unit covers under its cues,
   * so a compiled cycle length would be a second answer to a question the cue
   * already answers, and a seeded one would be unrelated to what the unit
   * does.
   */
  phase: IAutoMovieCompiledFormation.IPhase;

  /** Digest of every field above except this digest. */
  digest: string;
}

/** Named shapes of `IAutoMovieCompiledFormation`. */
export namespace IAutoMovieCompiledFormation {
  /** The `phase` of `IAutoMovieCompiledFormation`. */
  export interface IPhase {
    /**
     * Domain-separated safe-integer seed.
     *
     * @type int64
     * @minimum -9007199254740991
     * @maximum 9007199254740991
     */
    seed: number;
  }
}
