import type { IQuadrupedSkinStation } from "./IQuadrupedSkinStation";

/**
 * A closed skin tube: oval sections along a bent axis, each end closed by a
 * dome or a flat disc.
 */
export interface IQuadrupedSkinTube {
  /** The sections from one end to the other, at least two, none repeated. */
  stations: readonly IQuadrupedSkinStation[];

  /** The vertices round each section, a multiple of four. */
  sides: number;

  /**
   * How far a dome closes the first section beyond it along the axis, metres;
   * zero closes it with a flat disc.
   */
  start: number;

  /** Likewise at the last section. */
  end: number;
}
