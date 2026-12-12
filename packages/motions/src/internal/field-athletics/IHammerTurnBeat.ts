import type { IAutoMovieMotionHumanHammerTurn } from "@automovie/interface";

/** A complete turn's next support names on the wind-up and recovery clock. */
export interface IHammerTurnBeat {
  turn: IAutoMovieMotionHumanHammerTurn["turns"][number];
  heel: string;
  ball: string;
  plant: string;
  end: string;
}
