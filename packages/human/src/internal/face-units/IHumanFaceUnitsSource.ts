/**
 * MakeHuman's face targets on HM08 as the converter encodes them: little-endian
 * typed arrays in base64, metres in the realized frame.
 */
export interface IHumanFaceUnitsSource {
  /** Region vertices, the body's first, then the lower teeth's. */
  vertexCount: number;

  /** Index of the first lower-teeth vertex. */
  teethStart: number;

  /** Float32 rest positions, three per vertex. */
  positions: string;

  /** Uint16 vertex indices of the body's region polygons, concatenated. */
  polygons: string;

  /** Uint32 start of each polygon in `polygons`, then the total. */
  polygonStarts: string;

  /**
   * Uint8 flags per vertex: 1 inside the oral cavity behind the fissure's rim,
   * 2 on the rim loop, 4 a lower tooth.
   */
  flags: string;

  /** Float32 MPFB2 weight of the head bone's subtree per vertex. */
  head: string;

  /** Float32 MPFB2 weight of the jaw bone's subtree per vertex. */
  jaw: string;

  /** Float32 MPFB2 weight of `orbicularis03`, the upper lids, per vertex. */
  upperLid: string;

  /** Float32 MPFB2 weight of `orbicularis04`, the lower lids, per vertex. */
  lowerLid: string;

  /** The landmarks of the thin-plate spline, located on HM08 by definition. */
  landmarks: {
    /** Landmark name, as `IAutoMovieHumanFaceLandmarks` names it. */
    name: string;
    /** The definition the vertices were chosen by. */
    definition: string;
    /** HM08 vertex indices averaged; empty for a group mean. */
    vertices: number[];
    /** The landmark, metres in the realized frame. */
    point: number[];
  }[];

  /** The targets, `faceunits01`'s by name, then `visemes02`'s. */
  targets: {
    /** The source's name: an ARKit channel or a `viseme_` name. */
    name: string;
    /** The source pack. */
    pack: "faceunits01" | "visemes02";
    /** SHA-256 of the target file, for a faceunit. */
    sha256: string;
    /** Uint16 region indices of the moved vertices, ascending. */
    indices: string;
    /** Float32 shifts, three per moved vertex. */
    deltas: string;
  }[];
}
