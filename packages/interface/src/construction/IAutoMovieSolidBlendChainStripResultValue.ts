import type { IAutoMovieLoftChain } from "./IAutoMovieLoftChain";

/** The `IStripResult`. */
export interface IAutoMovieSolidBlendChainStripResultValue {
  /**
   * New periodic strip chain with station span [0,length]; shared factory
   * frame objects remain subject to the documented alias-mutation
   * limitation.
   */
  chain: IAutoMovieLoftChain;

  /**
   * Positive finite mean distance between paired rail points, in millimetres;
   * null replaces the entire result when this span or the orientation anchor
   * is unusable.
   *
   * @exclusiveMinimum 0
   */
  length: number;
}
