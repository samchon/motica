import type {
  AutoMovieVector2Tuple,
  IAutoMovieGeometryError,
  IAutoMovieLoftSectionNative,
  IAutoMovieLoftViewRead,
  IAutoMovieResult,
  IAutoMovieViewChain,
  IAutoMovieViewConic,
} from "@automovie/interface";

import { chainPoint } from "./chainPoint";
import { declares } from "./declares";
import { pointFrom } from "./pointFrom";
import { prepare } from "./prepare";
import { section } from "./section";
import { valued } from "./valued";

/** Prepare a native section's point reader. */
export function point(
  inputs: IAutoMovieLoftViewRead.IValues,
): IAutoMovieResult<IAutoMovieLoftSectionNative.Reader<AutoMovieVector2Tuple>, IAutoMovieGeometryError, null> {
  if (declares(inputs)) {
    const mapped: IAutoMovieResult<IAutoMovieViewChain.IFieldInput, IAutoMovieGeometryError, null> = valued(inputs);
    if (!mapped.success) return mapped;
    const built: IAutoMovieResult<IAutoMovieViewChain.ISection, IAutoMovieGeometryError, null> = section(mapped.value);
    return built.success ? { ...built, value: chainPoint(built.value) } : built;
  }
  const prepared: IAutoMovieResult<IAutoMovieViewConic.ICurve, IAutoMovieGeometryError, null> = prepare(inputs);
  return prepared.success ? { ...prepared, value: pointFrom(prepared.value) } : prepared;
}
