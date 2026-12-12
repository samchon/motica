import type {
  IAutoMovieMotionHumanArmPlanned,
  IAutoMovieMotionHumanBody,
} from "@automovie/interface";

import type { IAdmittedHumanArmTrajectory } from "../arm-trajectory/solver/IAdmittedHumanArmTrajectory";
import type { IHumanArmPlannedProblemReaders } from "./IHumanArmPlannedProblemReaders";
import type { IHumanArmPlannedReads } from "./IHumanArmPlannedReads";
import type { IHumanArmPlannedRefusal } from "./IHumanArmPlannedRefusal";
import type { humanArmPlannedPlanned } from "./humanArmPlannedPlanned";

/**
 * What an arms' plan solves with.
 */
export interface IHumanArmPlannedSolveScope {
  /**
   * The body.
   */
  body: IAutoMovieMotionHumanBody;

  /**
   * The span's instants.
   */
  span: IAutoMovieMotionHumanArmPlanned.ISpan;

  /**
   * The arms.
   */
  carries: readonly IAutoMovieMotionHumanArmPlanned.IPlanned[];

  /**
   * The group's handover; nothing is read or kept when absent.
   */
  plan: Parameters<typeof humanArmPlannedPlanned>[4];

  /**
   * The laid trajectory (`prepareHumanArmTrajectoryTrajectory`).
   */
  laid: IAdmittedHumanArmTrajectory | undefined;

  /**
   * An arm's own fit (`motionHumanArmPlannedReads`).
   */
  fitted: IHumanArmPlannedReads["fitted"];

  /**
   * An arm's goal (`motionHumanArmPlannedReads`).
   */
  aimed: IHumanArmPlannedReads["aimed"];

  /**
   * The posture without the planned arms
   * (`motionHumanArmPlannedReads`).
   */
  without: IHumanArmPlannedReads["without"];

  /**
   * Each instant's posture read (`motionHumanArmPlannedReads`).
   */
  read: IHumanArmPlannedReads["read"];

  /**
   * Each instant's base and finger states (`motionHumanArmPlannedReads`).
   */
  instants: IHumanArmPlannedReads["instants"];

  /**
   * The optimiser's first waypoints' cut (`motionHumanArmPlannedProblem`).
   */
  waypoints: IHumanArmPlannedProblemReaders["waypoints"];

  /**
   * The problem, of waypoints and each arm's own fit at the hold's start
   * (`motionHumanArmPlannedProblem`).
   */
  problem: IHumanArmPlannedProblemReaders["problem"];

  /**
   * Where the plan names a refusing group.
   * Returns: The refusal record; none when none is asked.
   */
  refusal: () => IHumanArmPlannedRefusal | undefined;

  /**
   * The planner, for each arm's own plan
   * (`humanArmPlannedPlanned`).
   */
  planned: typeof humanArmPlannedPlanned;
}
