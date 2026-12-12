import type { IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieEngineMotionOrbit } from "../../motion/AutoMovieEngineMotionOrbit";
import type { IOrbitAscentRefusal } from "./IOrbitAscentRefusal";

export type IOrbitAscentResult =
  | IAutoMovieResult.ISuccess<AutoMovieEngineMotionOrbit.IAscentPlan, never>
  | IOrbitAscentRefusal;
