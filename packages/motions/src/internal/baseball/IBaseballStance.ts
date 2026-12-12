import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

/** The entered footing and crouch shared by the two fielding positions. */
export interface IBaseballStance {
  phases: IAutoMovieMotionHumanPhases<"start" | "set" | "ready" | "relax" | "end">;
  base: IAutoMovieMotionHumanPreparedPart;
  crouched: IAutoMovieMotionHumanPreparedPart;
  lowered: IAutoMovieMotionHumanActionContext;
  decisive: "ready";
  catcher: boolean;
  throwing: AutoMovieHumanSide;
  gloved: AutoMovieHumanSide;
}
