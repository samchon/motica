import type { AutoMovieEngineMotionFrame } from "@automovie/engine";
import type { IAutoMovieMotionHumanPropReader } from "@automovie/interface";

import type { HumanPostureAt } from "./HumanPostureAt";

/** An entity that can additionally report findings at a prop's material site. */
export type IHumanFrameEntityReader = AutoMovieEngineMotionFrame.IReader<HumanPostureAt> &
  Pick<IAutoMovieMotionHumanPropReader, "prepareSiteResult">;
