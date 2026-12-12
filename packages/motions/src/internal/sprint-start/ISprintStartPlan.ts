import type {
  AutoMovieHumanSide,
  IAutoMovieMotionClock,
  IAutoMovieMotionHumanActionPlan,
} from "@automovie/interface";

import type { ISprintSetPalm } from "./ISprintSetPalm";

/** The sprint start's legs, trunk and contacts, its clock and the set's palms. */
export interface ISprintStartPlan {
  /** The plan of every channel but the arms. */
  plan: IAutoMovieMotionHumanActionPlan;

  /** The act's clock, whose instants the arms read. */
  clock: IAutoMovieMotionClock;

  /** Each palm on the line as the set's fit lays it. */
  palms: Record<AutoMovieHumanSide, ISprintSetPalm>;

  /** Whether the runner drives away after the gun. */
  drives: boolean;
}
