import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/**
 * A deterministic atlas of complete bicubic Bernstein patches.
 *
 * Shared coefficient indices, not coordinate equality, declare shared corners
 * and complete cubic edges; reversing an edge reverses its four indices.
 * Optional `boundaryBindings` construct an edge from one saved cubic interval
 * before derivative bounds and tessellation. This recipe supplies a field, not
 * its observations or source mesh; parameter continuity, injectivity and source
 * fidelity are separate qualifications. Resource exhaustion keeps an explicit
 * partial realization.
 */
export interface IAutoMovieBicubicAtlasGeometry {
  /** Geometry recipe discriminator. */
  type: "bicubic-atlas";

  /**
   * Nonempty physical identity domain; coefficient indices are local to this
   * atlas.
   *
   * @minLength 1
   */
  topologyDomain: string;

  /**
   * Bernstein coefficient positions in model metres, finite, with finite
   * millimetre conversions.
   */
  controls: IAutoMovieVector3[];

  /**
   * Unique patch ids and sixteen coefficient indices, `u` varying fastest
   * within each `v` row.
   */
  patches: IAutoMovieBicubicAtlasGeometry.IPatch[];

  /**
   * Source-free cubic position owners; each interval uses this complete
   * canonical net.
   */
  boundaryAuthorities?: IAutoMovieBicubicAtlasGeometry.IBoundaryAuthority[];

  /**
   * Explicit edge constructions from an oriented canonical interval; normal
   * fans stay independent.
   */
  boundaryBindings?: IAutoMovieBicubicAtlasGeometry.IBoundaryBinding[];

  /**
   * Positive field-to-triangle approximation request in metres; finite, with a
   * finite millimetre conversion.
   *
   * @exclusiveMinimum 0
   */
  tolerance: number;

  /**
   * Positive safe integer adaptive-cell budget shared by all patches.
   *
   * @exclusiveMinimum 0
   * @type int64
   * @maximum 9007199254740991
   */
  maxCells: number;

  /**
   * At cell exhaustion, retain each finite current leaf with an unqualified
   * approximation estimate, or omit it. Omitted means the strict policy.
   */
  cellBudgetPolicy?: "retain-coarse" | "omit-unresolved";

  /**
   * Safe-integer emitted-vertex budget of at least three; exhaustion preserves
   * earlier complete chunks.
   */
  maxVertices: number;

  /**
   * Optional observation-fit status. An invalid measured residual yields a
   * diagnostic while structurally valid patches stay displayable.
   */
  sourceFit?: IAutoMovieBicubicAtlasGeometry.ISourceFit;
}

/** Authored atlas patch, boundary and source qualification values. */
export namespace IAutoMovieBicubicAtlasGeometry {
  /** One authored bicubic patch and its original control ordinals. */
  export interface IPatch {
    /**
     * Unique nonempty patch identity within this atlas.
     *
     * @minLength 1
     */
    id: string;

    /** Sixteen safe control ordinals, with U varying fastest in each V row. */
    controlIds: number[];
  }

  /** One named complete cubic with four ordered control ordinals. */
  export interface IBoundaryAuthority {
    /**
     * Unique nonempty identity of the complete canonical cubic.
     *
     * @minLength 1
     */
    id: string;

    /** Four ordered safe control ordinals defining the complete cubic net. */
    controlIds: [number, number, number, number];
  }

  /** One authored patch-side restriction on a complete cubic. */
  export interface IBoundaryBinding {
    /** Existing patch identity whose side is constructed. */
    patch: string;

    /** Parameter-square side: 0 is v=0, 1 is u=1, 2 is v=1, 3 is u=0. */
    side: 0 | 1 | 2 | 3;

    /** Existing complete cubic identity in boundaryAuthorities. */
    authority: string;

    /**
     * Start parameter on the canonical cubic in [0, 1].
     *
     * @minimum 0
     * @maximum 1
     */
    start: number;

    /**
     * Distinct end parameter in [0, 1]; end below start reverses orientation.
     *
     * @minimum 0
     * @maximum 1
     */
    end: number;

    /**
     * Nonempty identity selecting an independently retained analytic normal
     * fan.
     *
     * @minLength 1
     */
    normalFan: string;
  }

  /** Independent producer qualification of the earlier source fit. */
  export interface ISourceFit {
    /**
     * `true` only when the producer's declared sample and numerical checks
     * passed.
     */
    qualified: boolean;
    /**
     * Largest finite observation residual in metres, or `null` if none was
     * measured.
     */
    maximumResidual: number | null;
    /**
     * Patch ids whose source fit remains unqualified, independent of structural
     * validity.
     */
    unqualifiedPatches: string[];
    /** Source-free numerical, registration and observation-coverage limitations. */
    diagnostics: string[];
  }
}
