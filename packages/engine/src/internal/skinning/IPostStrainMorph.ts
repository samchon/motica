/** Additional morph displacement applied after the driven strain solve. */
export interface IPostStrainMorph {
  /** Resolved weights minus driven weights in the original target order. */
  weights: readonly number[];

  /** Rest deltas, replaced by posed vectors as each point is skinned. */
  vectors: Float64Array;
}
