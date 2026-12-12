/**
 * HM08's sampled region after Catmull-Clark subdivision: quads whose vertices
 * are fixed combinations of the region's vertices.
 */
export interface IHumanFaceUnitsSubdivision {
  /** The subdivided vertices. */
  vertexCount: number;

  /** Each subdivided vertex's place, three per vertex, metres. */
  positions: Float64Array;

  /** Four subdivided vertices per quad. */
  quads: Int32Array;

  /** Each quad's region polygon, by order in `IHumanFaceUnits.polygons`. */
  parents: Int32Array;

  /** Each subdivided vertex's first entry in its stencil, then the total. */
  stencilStarts: Int32Array;

  /** Per stencil entry, a region vertex. */
  stencilSources: Int32Array;

  /** Per stencil entry, its weight; a vertex's weights sum to one. */
  stencilWeights: Float64Array;
}
