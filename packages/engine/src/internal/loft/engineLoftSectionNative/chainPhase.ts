import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftSectionNative,
  IAutoMovieLoftSectionPhase,
  IAutoMovieResult,
  IAutoMovieViewChain,
} from "@automovie/interface";

import type { Direction } from "./Direction";
import type { Reader } from "./Reader";
import { met } from "./met";
import { polarPhase } from "./polarPhase";
import { towards } from "./towards";

/** Read a chain's point and two phase derivatives along its rays. */
export function chainPhase(
  read: Reader,
): IAutoMovieLoftSectionNative.Reader<IAutoMovieLoftSectionPhase> {
  return (phi: number): IAutoMovieResult<IAutoMovieLoftSectionPhase, IAutoMovieGeometryError, null> => {
    const at: IAutoMovieResult<IAutoMovieViewChain.IReading, IAutoMovieGeometryError, null> = met(read, phi);
    if (!at.success) return at;
    const direction: IAutoMovieResult<Direction, IAutoMovieGeometryError, null> = towards(at.value.point);
    if (!direction.success) return direction;
    const radial: IAutoMovieViewChain.IReading["radial"] = at.value.radial;
    return { ...at, value: polarPhase(direction.value, [radial[0], radial[2], radial[5]]) };
  };
}
