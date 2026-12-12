import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftSectionNative,
  IAutoMovieLoftSectionPhase,
  IAutoMovieLoftViewRead,
  IAutoMovieResult,
  IAutoMovieViewChain,
  IAutoMovieViewConic,
} from "@automovie/interface";

import { chainPhase } from "./chainPhase";
import { declares } from "./declares";
import { phaseFrom } from "./phaseFrom";
import { prepare } from "./prepare";
import { reader } from "./types/reader";
import { valued } from "./valued";
import type { Reader } from "./Reader";

/** Prepare a native section's point and phase derivative reader. */
export function phase(
  inputs: IAutoMovieLoftViewRead.IValues,
): IAutoMovieResult<IAutoMovieLoftSectionNative.Reader<IAutoMovieLoftSectionPhase>, IAutoMovieGeometryError, null> {
  if (declares(inputs)) {
    const mapped: IAutoMovieResult<IAutoMovieViewChain.IFieldInput, IAutoMovieGeometryError, null> = valued(inputs);
    if (!mapped.success) return mapped;
    const built: IAutoMovieResult<Reader, IAutoMovieGeometryError, null> = reader(mapped.value);
    return built.success ? { ...built, value: chainPhase(built.value) } : built;
  }
  const prepared: IAutoMovieResult<IAutoMovieViewConic.ICurve, IAutoMovieGeometryError, null> = prepare(inputs);
  return prepared.success ? { ...prepared, value: phaseFrom(prepared.value) } : prepared;
}
