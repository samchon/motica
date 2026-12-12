import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanSurface,
} from "@automovie/interface";

import { prepareHumanFootSole } from "../../foot-support/prepareHumanFootSole";
import type { ISurface as IHumanSupportStepPlantsSurface } from "./ISurface";
import type { prepareSurfaces } from "./prepareSurfaces";
import type { PrepareMoved as HumanSupportStepPlantsPrepareMoved } from "./PrepareMoved";

/**
 * What the assignment reads of the step.
 */
export interface IStep {
  /**
   * The step's context.
   */
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSurface.ISupportStepParams>;

  /**
   * A point moved by a support's motion.
   */
  prepareMoved: HumanSupportStepPlantsPrepareMoved;

  /**
   * The surfaces of the support left at a second of the step; none on the
   * ground.
   */
  fromSurfaces: ReturnType<typeof prepareSurfaces> | undefined;

  /** Surfaces already measured to establish the step's opening height. */
  opening: IHumanSupportStepPlantsSurface[];

  /**
   * The surfaces of the support arrived on at a second of the step; none on
   * the ground.
   */
  ontoSurfaces: ReturnType<typeof prepareSurfaces> | undefined;

  /**
   * Each foot's sole outline for an ankle goal.
   */
  soles: Record<AutoMovieHumanSide, ReturnType<typeof prepareHumanFootSole>>;

  /**
   * The height the walk is planned at, world metres.
   */
  level: number;

  /**
   * How far the entry's soles sit from the declared surface they stand on,
   * metres.
   */
  settled: number;
}
