/** Geometry admitted for a separately realized part before skin loading. */
export interface IHumanCapturePieceReport {
  /** Name of the eye, dental arch, gum or tongue. */
  name: string;

  /** Number of triangles that reached the mesh. */
  triangles: number;

  /** Construction diagnostics, including failures within a grouped arch. */
  diagnostics: string[];
}
