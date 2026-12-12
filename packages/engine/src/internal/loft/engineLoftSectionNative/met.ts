import type { IAutoMovieGeometryError, IAutoMovieResult, IAutoMovieViewChain } from "@automovie/interface";

import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import type { Reader } from "./Reader";

/** Read the chain's ray and radial derivatives at a phase. */
export function met(
  read: Reader,
  phi: number,
): IAutoMovieResult<IAutoMovieViewChain.IReading, IAutoMovieGeometryError, null> {
  const at: IAutoMovieViewChain.IReading | null = read(phi);
  return at === null
    ? refuseGeometry("surface", "The split-quarter chain has no admitted phase reading.", { path: "$input.phase", value: phi })
    : { success: true, value: at };
}
