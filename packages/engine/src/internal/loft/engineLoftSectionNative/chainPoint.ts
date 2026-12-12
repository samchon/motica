import type {
  AutoMovieVector2Tuple,
  IAutoMovieGeometryError,
  IAutoMovieLoftSectionNative,
  IAutoMovieResult,
  IAutoMovieViewChain,
} from "@automovie/interface";

import { AutoMovieEngineViewChain } from "../../../geometry/AutoMovieEngineViewChain";
import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import type { Direction } from "./Direction";
import { towards } from "./towards";

/** Read a chain's arc point at a phase, without derivatives. */
export function chainPoint(
  chain: IAutoMovieViewChain.ISection,
): IAutoMovieLoftSectionNative.Reader<AutoMovieVector2Tuple> {
  return (phi: number): IAutoMovieResult<AutoMovieVector2Tuple, IAutoMovieGeometryError, null> => {
    const at: IAutoMovieViewChain.IRead | null = AutoMovieEngineViewChain.read(
      chain,
      phi,
    );
    if (at === null)
      return refuseGeometry(
        "surface",
        "The split-quarter chain has no admitted phase reading.",
        { path: "$input.phase", value: phi },
      );
    const direction: IAutoMovieResult<Direction, IAutoMovieGeometryError, null> = towards(at.point);
    return direction.success ? { ...direction, value: direction.value.p } : direction;
  };
}
