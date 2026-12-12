import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanOperate,
  IAutoMovieMotionHumanStrikingHeld,
} from "@automovie/interface";
import type { operateLongInsert } from "../operateLongInsert";

/**
 * A routed operation.
 */
export interface IRouted {
  /**
   * The context, an insertion's depth resolved.
   */
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanOperate.IParams>;

  /** The admitted held frame for a short insertion. */
  inserted?: IAutoMovieMotionHumanStrikingHeld.ITool;

  /**
   * The long insertion's plan, when it applies.
   */
  plan?: ReturnType<typeof operateLongInsert>;
}
