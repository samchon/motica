import type {
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { prepareHumanBeneathObservation } from "../../reference-frames/prepareHumanBeneathObservation";

/** The fixed inputs to preparing the course. */
export interface ICourseSetup {
  start: number;
  end: number;
  entry: IAutoMovieRigidTransform;
  beneath?: ReturnType<typeof prepareHumanBeneathObservation>;
}
