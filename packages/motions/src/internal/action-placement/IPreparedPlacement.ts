import type { IResult as IPrepareHumanContextResult } from "../human-performance-aim/prepare-human-context/IResult";
import type { IPaced as IPreparePaceHumanMotionPaced } from "./prepare-pace-human-motion/IPaced";

/** A paced placement and its settled context stage. */
export interface IPreparedPlacement<Motion = IAutoMovieMotionHumanPrepared>
  extends IPreparePaceHumanMotionPaced<Motion> {
  rebase: IPrepareHumanContextResult["rebase"];
  settle: IPrepareHumanContextResult["settle"];
}
import type { IAutoMovieMotionHumanPrepared } from "@automovie/interface";
