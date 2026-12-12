import type { IHumanSelfContactPair } from "./IHumanSelfContactPair";

/** One pose's self-contact over a surface split into regions. */
export interface IHumanSelfContactMeasurement {
  /**
   * Every region pair that crosses or is in contact, ordered by the lower
   * region number, then the higher.
   */
  pairs: IHumanSelfContactPair[];

  /** Wall-clock time the measurement took, milliseconds. */
  milliseconds: number;
}
