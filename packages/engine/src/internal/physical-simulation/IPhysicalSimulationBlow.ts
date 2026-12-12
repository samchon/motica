import type {
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieEngineXpbdBody } from "../../physics/AutoMovieEngineXpbdBody";

/** One authored blow, its segment and its impulse resolved. */
export interface IPhysicalSimulationBlow {
  struck: AutoMovieEngineXpbdBody;
  subject: string;
  point: IAutoMovieVector3;
  impulse: IAutoMovieVector3;
  softens: boolean;
  complianceSeconds: number;
}
