import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";

/** An authored simulation or a measured trajectory missed a physical premise. */
export type IAutoMoviePhysicalSimulationError = IAutoMovieErrorBase<
  "physical-simulation",
  | "budget"
  | "settings"
  | "body"
  | "target"
  | "relationship"
  | "floor-domain"
  | "return-anchor"
  | "return-angle"
  | "return-floor"
  | "return-contact"
>;
