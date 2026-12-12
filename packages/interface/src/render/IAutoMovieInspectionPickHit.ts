import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/** One drawn surface the ray through a picked point crosses. */
export interface IAutoMovieInspectionPickHit {
  /** Inspection path of the drawn object hit. */
  path: string;

  /**
   * Scene node the object belongs to: the first name of its path, which is the
   * actor's or prop's node id in a built scene. Empty for an object at the
   * scene root without a name.
   */
  node: string;

  /**
   * For a skinned mesh, the bone whose skin weights, blended across the hit
   * triangle by the hit's barycentric coordinates, are largest at the hit; null
   * for a mesh without a skin.
   */
  bone: IAutoMovieInspectionPickHit.IBone | null;

  /** The hit material's name, or null when it has none. */
  material: string | null;

  /** The hit material's three.js type, such as `MeshStandardMaterial`. */
  materialType: string;

  /**
   * Whether the material draws opaque: false for a transparent or transmissive
   * material, which the picture shows the next hit through.
   */
  opaque: boolean;

  /** Depth of the hit along the camera's view axis, metres. */
  depth: number;

  /** World point of the hit, metres. */
  point: IAutoMovieVector3;
}

/** Named shapes of `IAutoMovieInspectionPickHit`. */
export namespace IAutoMovieInspectionPickHit {
  /** The dominant bone at a hit on a skinned mesh. */
  export interface IBone {
    /** The bone's name in its skeleton. */
    name: string;

    /**
     * Its blended skin weight at the hit, in [0, 1].
     *
     * @minimum 0
     * @maximum 1
     */
    weight: number;
  }
}
