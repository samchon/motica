import type {
  IAutoMovieMotionHumanSimulation,
  IAutoMoviePhysicalOwnershipEvent,
} from "@automovie/interface";

import type { IHumanSimulatedPerformer } from "./IHumanSimulatedPerformer";

/** A prepared window and its segment ownership readers. */
export interface IHumanSimulationReading {
  /**
   * The engine's record of the window.
   */
  record: IAutoMovieMotionHumanSimulation | null;

  /** The first displayable sample, on the film clock. */
  start: number;

  /** Prepared segment history over the baked cache. */
  owned?: (
    subject: string,
    bone: string,
  ) => (t: number) => IAutoMoviePhysicalOwnershipEvent["kind"];

  /**
   * Where the window ends, film seconds, on the grid.
   */
  end: number;

  /**
   * Whether it runs to the film's end, whose last second it then shows.
   */
  last: boolean;

  /**
   * Each simulated performer's pose reader.
   */
  performers: readonly IHumanSimulatedPerformer[];
}
