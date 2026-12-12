import type { IAutoMovieAngleRange } from "@automovie/interface";

import type { ITravelCoupling } from "./ITravelCoupling";
import type { ITravelInterlock } from "./ITravelInterlock";

/*
 * One one-axis joint of a prepared rig, its leader's and its holder's places,
 * and its coupling's two readings.
 */
export interface ITravelJoint {
  at: number;
  limit: IAutoMovieAngleRange | null;
  unit: "m" | "degrees";

  /**
   * How it follows its leader; null for a joint that leads itself.
   */
  coupling: ITravelCoupling | null;

  /**
   * What holds it; null for a joint nothing interlocks.
   */
  interlock: ITravelInterlock | null;
}
