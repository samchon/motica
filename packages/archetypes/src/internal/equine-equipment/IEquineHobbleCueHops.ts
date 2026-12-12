import type { AutoMovieArchetypeEquineStanceCue } from "../../animals/AutoMovieArchetypeEquineStanceCue";

/*
 * The stance row of a hobbled equid: with its forelegs strapped together it
 * moves by short hops, both fores lifted and set down ahead together, the hinds
 * stepping up after them.
 */
/** Hops forward in a fore hobble. */
export interface IEquineHobbleCueHops extends AutoMovieArchetypeEquineStanceCue.IPhases {
  /** Selects this row: hops in a fore hobble. */
  kind: "hops";

  /**
   * How many hops, a whole number from one.
   *
   * @minimum 1
   * @multipleOf 1
   */
  count: number;

  /**
   * How far each hop carries the hooves forward, metres, positive.
   *
   * @exclusiveMinimum 0
   */
  length: number;

  /**
   * The most the hobble's cuffs' middles may stand apart on the fore cannons
   * (`AutoMovieArchetypeEquineHobble.ABOVE` over the fetlocks), metres,
   * positive: the forelegs never stand farther apart there.
   *
   * @exclusiveMinimum 0
   */
  strap: number;
}
