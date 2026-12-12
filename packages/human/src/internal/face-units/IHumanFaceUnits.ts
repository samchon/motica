/** MakeHuman's face targets on HM08, decoded into typed arrays. */
export interface IHumanFaceUnits {
  /** Region vertices, the body's first, then the lower teeth's. */
  vertexCount: number;

  /** Index of the first lower-teeth vertex. */
  teethStart: number;

  /** Rest positions, metres in the realized frame, three per vertex. */
  positions: Float32Array;

  /** Vertex indices of the body's region polygons, concatenated. */
  polygons: Uint16Array;

  /** Start of each polygon in `polygons`, then the total. */
  polygonStarts: Uint32Array;

  /** Per-vertex flags: 1 oral cavity, 2 the fissure's rim, 4 a lower tooth. */
  flags: Uint8Array;

  /** MPFB2 weight of the head bone's subtree per vertex. */
  head: Float32Array;

  /** MPFB2 weight of the jaw bone's subtree per vertex. */
  jaw: Float32Array;

  /** MPFB2 weight of `orbicularis03`, the upper lids, per vertex. */
  upperLid: Float32Array;

  /** MPFB2 weight of `orbicularis04`, the lower lids, per vertex. */
  lowerLid: Float32Array;

  /** Landmark positions by name, metres in the realized frame. */
  landmarks: ReadonlyMap<string, readonly number[]>;

  /** The targets, `faceunits01`'s then `visemes02`'s. */
  targets: {
    /** The source's name. */
    name: string;
    /** The source pack. */
    pack: "faceunits01" | "visemes02";
    /** Region indices of the moved vertices, ascending. */
    indices: Uint16Array;
    /** Shifts in metres, three per moved vertex. */
    deltas: Float32Array;
  }[];
}
