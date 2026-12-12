import type { IClimbStairsFeetFoot } from "../IClimbStairsFeetFoot";
import type { IClimbStairsFeetSwing } from "./IClimbStairsFeetSwing";

/**
 * A swing and the stance before it.
 */
export interface IInterval {
  start: number;
  end: number;
  standing: IClimbStairsFeetFoot;
  ratio: (t: number) => number;
  swing: IClimbStairsFeetSwing.IRead;
}
