import type { IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieEngineMotionFoothold } from "../../motion/AutoMovieEngineMotionFoothold";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";

/** Admit a sole against the terrain at one plan position. */
export type FitAtPoint = (x: number, z: number) =>
  | IAutoMovieResult.ISuccess<AutoMovieEngineMotionFoothold.IFoothold, never>
  | IKernelRefusal<AutoMovieEngineMotionFoothold.RefusalKind>;
