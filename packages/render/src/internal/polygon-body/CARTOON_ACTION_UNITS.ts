import type { AutoMovieRenderHumanCartoon } from "../../scene/AutoMovieRenderHumanCartoon";

/** FACS names in the order the cartoon driver reads them. */
export const CARTOON_ACTION_UNITS = Object.freeze([
  "innerBrowRaiser",
  "outerBrowRaiser",
  "browLowerer",
  "upperLidRaiser",
  "cheekRaiser",
  "lidTightener",
  "lipCornerPuller",
  "lipCornerDepressor",
  "lipStretcher",
  "lipTightener",
  "lipPressor",
  "lipsPart",
  "jawDrop",
  "mouthStretch",
  "lidDroop",
  "eyesClosed",
] as const) satisfies readonly AutoMovieRenderHumanCartoon.ActionUnit[];
