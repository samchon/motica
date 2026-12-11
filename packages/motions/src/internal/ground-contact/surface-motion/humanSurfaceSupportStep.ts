import type {
  IAutoMovieMotionHumanActionLaw,
} from "@automovie/interface";

import { HUMAN_SURFACE_AT_END } from "./HUMAN_SURFACE_AT_END";
import { HUMAN_SURFACE_YIELDS } from "./HUMAN_SURFACE_YIELDS";

/**
 * Step from one support onto another, either of which may move.
 */
export const humanSurfaceSupportStep: Pick<IAutoMovieMotionHumanActionLaw, "name" | "interrupts" | "yields"> =
  {
    name: "supportStep",
    interrupts: HUMAN_SURFACE_AT_END,
    yields: HUMAN_SURFACE_YIELDS,
  };
