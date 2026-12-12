import type { HumanFrameBefore } from "./HumanFrameBefore";
import type { HumanFrameDelay } from "./HumanFrameDelay";
import type { IHumanFrameScope } from "./IHumanFrameScope";

/**
 * Posture and entity reads for a bound frame.
 * The posture callback takes action seconds and the entity scope takes film seconds.
 */
export interface IEntityBinding {
  before: HumanFrameBefore | undefined;
  scope: IHumanFrameScope;
  delay: HumanFrameDelay;
}
