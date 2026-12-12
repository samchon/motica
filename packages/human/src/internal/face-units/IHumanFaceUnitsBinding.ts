/**
 * The binding of a prepared skin's face vertices to HM08's warped and
 * subdivided region, as MPFB2's mhclo binding holds base vertices and their
 * weights per proxy vertex: each bound vertex takes a weighted sum of the
 * subdivided vertices' shifts.
 */
export interface IHumanFaceUnitsBinding {
  /** The skin vertices offered for binding, ascending. */
  vertices: Int32Array;

  /** Per offered vertex, the carried shape key's share. Absent on a fully mobile surface. */
  mobility?: Float64Array;

  /**
   * Index of each offered vertex's first entry, then the total. A vertex no
   * target can move has none.
   */
  starts: Int32Array;

  /** Per entry, the subdivided vertex (`IHumanFaceUnitsSubdivision`). */
  sources: Int32Array;

  /** Per entry, its weight; a bound vertex's weights sum to one. */
  weights: Float64Array;
}
