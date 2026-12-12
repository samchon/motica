import type { AutoMovieEngineMotionFrame } from "@automovie/engine";
import type { IAutoMovieMotionHumanPropReader } from "@automovie/interface";

import type { HumanPostureAt } from "./HumanPostureAt";

/** Resolve an authored material site on the posed prop. */
export interface IHumanPropFrameReader extends AutoMovieEngineMotionFrame.IReader<HumanPostureAt> {
  type: "prop";
  prepareSite: NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>;
}
