import type { AutoMovieHumanoidBone, AutoMovieVector3Tuple } from "@automovie/interface";

/**
 * HM08's CC0 body surface in Human coordinates and sparse weight rows.
 *
 * Base64 fields store little-endian bytes. The converter records bone names
 * after folding MPFB2's extra segments into the corresponding Human bones.
 */
export interface IHumanBodyWeightSource {
  /** Rig anchors, in metres. */
  landmarks: Partial<Record<AutoMovieHumanoidBone, AutoMovieVector3Tuple>>;
  /** Human joint names indexed by slots. */
  palette: readonly AutoMovieHumanoidBone[];
  /** Float32 xyz triples in metres. */
  positions: string;
  /** Uint16 triangle indices. */
  indices: string;
  /** Uint32 offsets into slots and weights, one per vertex and a sentinel. */
  starts: string;
  /** Uint8 palette slots. */
  slots: string;
  /** Float32 weights before normalization or truncation. */
  weights: string;
}
