import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanWalkFacing,
  IAutoMovieMotionHumanWalkSteps,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IRunStanceStance } from "../locomotion/IRunStanceStance";
import type { IWalkPath } from "../walk-footprints/IWalkPath";
import type { IWalkPace } from "./IWalkPace";
import { type IWalkStepFootStep } from "./IWalkStepFootStep";

/** Footfalls, entry state and timing used to schedule both feet and the pelvis. */
export interface IWalkStepsPelvisScope {
  /**
   * Both feet were airborne at an outgoing running cut.
   */
  doubleFlight: boolean;

  /**
   * The walk's input.
   */
  input: IAutoMovieMotionHumanWalkSteps.IInput;

  /**
   * The body.
   */
  body: IAutoMovieMotionHumanBody;

  /**
   * Each foot's entered placement, laid flat.
   */
  start: Record<AutoMovieHumanSide, IAutoMovieMotionHumanFoot.IPlacement>;

  /**
   * The walk's path on the floor.
   */
  path: IWalkPath;

  /**
   * The walk's pace.
   */
  pace: IWalkPace;

  /**
   * A flight gait's stance, if the gait has flight.
   */
  flight: IRunStanceStance | undefined;

  /**
   * What the walk faces; its way when absent.
   */
  facing: IAutoMovieMotionHumanWalkFacing.IFacing | undefined;

  /**
   * Whether the walk turns in place.
   */
  inPlace: boolean;

  /**
   * A flight gait's held heel rise.
   */
  raised: number;

  /** Whether this gait keeps the forefoot through turns and arrival. */
  forefoot: boolean;

  /**
   * The footfalls.
   */
  steps: IWalkStepFootStep[];

  /**
   * The pelvis's heading at a second.
   * Parameter t: Action seconds.
   * Returns: The heading, degrees.
   */
  yawAt: (t: number) => number;

  /**
   * The step period, seconds.
   */
  T: number;

  /**
   * The swing, seconds.
   */
  swing: number;

  /**
   * The opening turn's time, seconds.
   */
  lag: number;

  /**
   * The first toe-off, seconds.
   */
  first: number;

  /**
   * The footfalls taken in place at the end (`walkSteps`); none when absent.
   */
  extra?: number;

  /**
   * The step periods a footprint lies ahead of its heel strike.
   */
  front: number;

  /**
   * The pelvis's distance along the path at a second.
   * Parameter t: Action seconds.
   * Returns: The distance, metres.
   */
  progress: (t: number, film?: number) => number;

  /**
   * The path's heading at a distance, nearest the starting heading.
   * Parameter s: The distance, metres.
   * Returns: The heading, degrees.
   */
  along$: (s: number) => number;

  /**
   * The heading faced at a floor point, nearest the starting heading.
   * Parameter at: The floor point.
   * Returns: The heading, degrees.
   */
  faced$: (at: IAutoMovieVector3, time: number) => number;
}
