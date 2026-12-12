import type { IHumanMotionFinding } from "./IHumanMotionFinding";

/** Facts still carried by an unwinding private preparation stage. */
export interface IHumanMotionAbortProps extends IHumanMotionFinding {
  /** Whether this stage cannot construct a playable performance. */
  structural?: boolean;
}
