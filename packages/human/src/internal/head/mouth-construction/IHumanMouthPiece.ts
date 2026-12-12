/** One oral material surface, in rest metres, and its construction diagnostics. */
export interface IHumanMouthPiece {
  /** Piece key understood by the skin binding. */
  name: string;
  /** Flattened xyz coordinates. */
  positions: number[];
  /** Triangle corners in outward order. */
  indices: number[];
  /** Any rejected source, seam or tessellation. */
  diagnostics: string[];
}
