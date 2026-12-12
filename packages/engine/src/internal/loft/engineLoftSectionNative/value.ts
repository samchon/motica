import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftSectionNative,
  IAutoMovieLoftViewRead,
  IAutoMovieResult,
  IAutoMovieViewChain,
  IAutoMovieViewConic,
} from "@automovie/interface";

import { AutoMovieEngineViewChain } from "../../../geometry/AutoMovieEngineViewChain";
import { AutoMovieEngineViewConic } from "../../../geometry/AutoMovieEngineViewConic";
import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import { declares } from "./declares";
import { prepare } from "./prepare";
import { section } from "./section";
import { valued } from "./valued";

/** Prepare the native section's scalar radius without derivatives. */
export function value(
  inputs: IAutoMovieLoftViewRead.IValues,
): IAutoMovieResult<IAutoMovieLoftSectionNative.Reader<number>, IAutoMovieGeometryError, null> {
  if (declares(inputs)) {
    const mapped: IAutoMovieResult<IAutoMovieViewChain.IFieldInput, IAutoMovieGeometryError, null> = valued(inputs);
    if (!mapped.success) return mapped;
    const chain: IAutoMovieResult<IAutoMovieViewChain.ISection, IAutoMovieGeometryError, null> = section(mapped.value);
    if (!chain.success) return chain;
    return {
      ...chain,
      value(phi: number): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
        const at: IAutoMovieViewChain.IRead | null =
          AutoMovieEngineViewChain.read(chain.value, phi);
        return at === null
          ? refuseGeometry("surface", "The split-quarter chain has no admitted phase reading.", { path: "$input.phase", value: phi })
          : { success: true, value: Math.hypot(...at.point) };
      },
    };
  }
  const geometry: IAutoMovieResult<IAutoMovieViewConic.ICurve, IAutoMovieGeometryError, null> = prepare(inputs);
  if (!geometry.success) return geometry;
  return {
    ...geometry,
    value(phi: number): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
      return AutoMovieEngineViewConic.value(geometry.value, phi);
    },
  };
}
