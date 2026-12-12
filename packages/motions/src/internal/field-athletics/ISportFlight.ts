import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

/** A supported release, a ballistic turn and the receiver of that turn. */
export interface ISportFlight extends Pick<IAutoMovieMotionHumanFlight.ITakeoff, "feet" | "arms"> {
  /** Motion family retained even on an incomplete flight. */
  family: "fosburyFlop" | "goalkeeperDive" | "slidingTackle";

  /** Seconds on the departing support. */
  push: number;

  /** Seconds available to absorb or stop the landing. */
  settle: number;

  /** Rotation about the centre of mass after the push. */
  turn: Omit<IAutoMovieMotionHumanFlight.IMeasureRotate, "release">;

  /** Receive the displayed approach on the prepared flight clock. */
  receive(
    context: IAutoMovieMotionHumanActionContext,
    phases: IAutoMovieMotionHumanPhases<"start" | "push" | "flight" | "touchdown" | "end">,
  ): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null>;
}
