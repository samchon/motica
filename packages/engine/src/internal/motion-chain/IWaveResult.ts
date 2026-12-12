import type { IAutoMovieResult } from "@automovie/interface";

import type { IAutoMovieEngineMotionChainWave } from "../../motion/IAutoMovieEngineMotionChainWave";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";

export type IWaveResult =
  | IAutoMovieResult.ISuccess<
      IAutoMovieEngineMotionChainWave.IPrepared,
      never
    >
  | IKernelRefusal<IAutoMovieEngineMotionChainWave.RefusalKind>;
