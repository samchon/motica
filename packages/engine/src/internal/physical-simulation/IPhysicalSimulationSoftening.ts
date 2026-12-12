import type { AutoMovieEngineXpbdBody } from "../../physics/AutoMovieEngineXpbdBody";

/** Native segments and matching compliance duration after contact. */
export interface IPhysicalSimulationSoftening {
  readonly seconds: number;
  readonly bones: ReadonlyMap<string, AutoMovieEngineXpbdBody>;
}
