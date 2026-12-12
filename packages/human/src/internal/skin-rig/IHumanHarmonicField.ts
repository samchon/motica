/** A cotangent Dirichlet system over welded skin vertices. */
export interface IHumanHarmonicField {
  /** Free node index for a canonical vertex, or -1 when it is fixed. */
  unknown: Int32Array;

  /** Canonical vertex for each free node. */
  nodes: readonly number[];

  /** Visit edges from free nodes to fixed canonical vertices. */
  boundary: (visit: (i: number, vertex: number, weight: number) => void) => void;

  /** Extend one weighted boundary sum to the free nodes. */
  solve: (rhs: Float64Array) => Float64Array;
}
