/** When each step of a planned walk lifts and lands, on its own clock. */
export interface IHumanWalkTiming {
  /** Each step's toe-off, seconds from the first, which is zero. */
  lifts: readonly number[];

  /** Each step's heel strike, seconds from the first toe-off. */
  lands: readonly number[];
}
