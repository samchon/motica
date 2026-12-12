import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanStrikingBlade,
} from "@automovie/interface";
import type { planStrikingBlade } from "../planStrikingBlade";

export type StrikingBladePlan = (
  context: IAutoMovieMotionHumanActionContext,
  stroke: IAutoMovieMotionHumanStrikingBlade.IStroke,
  along?: boolean,
) => ReturnType<typeof planStrikingBlade>;
