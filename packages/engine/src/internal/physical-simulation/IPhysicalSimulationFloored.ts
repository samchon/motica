import type { AutoMovieEngineXpbdBody } from "../../physics/AutoMovieEngineXpbdBody";
import type { IPhysicalFloorShape } from "./IPhysicalFloorShape";

/** One segment, whose shapes stay inside the floor's bounds. */
export interface IPhysicalSimulationFloored {
  rigid: AutoMovieEngineXpbdBody;
  shapes: readonly IPhysicalFloorShape[];
  body: string;
  bone: string;
}
