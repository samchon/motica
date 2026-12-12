import type { IContext as IHumanArmTrajectoryModelContext } from "../human-arm-trajectory-model/IContext";
import type { IEvaluation as IHumanArmTrajectoryModelEvaluation } from "../human-arm-trajectory-model/IEvaluation";
import type { IProblem as IHumanArmTrajectoryProblem } from "../human-arm-trajectory/IProblem";
import {
  prepareHumanArmTrajectoryContext,
} from "../prepareHumanArmTrajectoryContext";
import type { IHumanArmTrajectoryKnotRates } from "../timing/IHumanArmTrajectoryKnotRates";
import { prepareHumanArmTrajectoryEvaluate } from "./prepareHumanArmTrajectoryEvaluate";

/**
 * The prepared inputs and verdict shared by admission and fallback.
 */
export interface IHumanArmLaidTrajectoryRead {
  /**
   * The input in the frame the context was prepared in.
   */
  readonly problem: IHumanArmTrajectoryProblem;

  /** Whether the authored problem was reflected to use the right-first frame. */
  readonly mirrored?: true;

  /**
   * The context builder.
   */
  of: ReturnType<typeof prepareHumanArmTrajectoryContext>;

  /**
   * The context at the trajectory's waypoints, the frame grid of the span.
   */
  readonly context: IHumanArmTrajectoryModelContext;

  /**
   * The all-waypoint evaluator on this exact context and pace.
   */
  readonly evaluate: ReturnType<typeof prepareHumanArmTrajectoryEvaluate>;

  /**
   * The trajectory's coordinates at those waypoints, each arm's.
   */
  x: number[][][];

  /**
   * The bounded rates given to the returned trajectory reader.
   */
  rates?: IHumanArmTrajectoryKnotRates;

  /**
   * The model's reading of the trajectory there; absent for a stretch cut from a
   * refused trajectory (`HumanArmTrajectory.solve`), which is solved from that
   * trajectory alone.
   */
  evaluation?: IHumanArmTrajectoryModelEvaluation;
}
