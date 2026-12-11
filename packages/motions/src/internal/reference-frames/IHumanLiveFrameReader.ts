import type {
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { HumanPostureAt } from "./HumanPostureAt";
import type { IPreparedHumanFrameReader } from "./IPreparedHumanFrameReader";

export interface IHumanLiveFrameReader {
  pose: (before: HumanPostureAt, t: number) => IAutoMovieRigidTransform;
  at: (before: HumanPostureAt, t: number) => ReturnType<IPreparedHumanFrameReader["at"]>;
  sample: (before: HumanPostureAt, t: number) => ReturnType<IPreparedHumanFrameReader["sample"]>;
}
