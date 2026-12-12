/** Model-wide topology and one reconstruction workspace per instance. */
export interface IPreparedSkinStrain {
  /** First render vertex for every physical point. */
  readonly vertex: Int32Array;
  instantiate(): (
    positions: Float64Array,
    read: (vertices: Int32Array, out: Float64Array, slots: Int32Array) => void,
  ) => void;
  /** Accumulate oriented double areas after both strain and contact. */
  accumulateNormals(positions: Float64Array, normals: Float64Array): void;
}
