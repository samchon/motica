import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftSectionNative,
  IAutoMovieLoftViewRead,
  IAutoMovieResult,
  IAutoMovieViewChain,
  IAutoMovieViewConic,
} from "@automovie/interface";

import { chainPhase } from "./chainPhase";
import { chainPoint } from "./chainPoint";
import { declares } from "./declares";
import { phaseFrom } from "./phaseFrom";
import { pointFrom } from "./pointFrom";
import { prepare } from "./prepare";
import { section } from "./section";
import { reader } from "./types/reader";
import { valued } from "./valued";
import type { Reader } from "./Reader";

/** Prepare a native section's point and phase readers. */
export function curve(
  inputs: IAutoMovieLoftViewRead.IValues,
): IAutoMovieResult<IAutoMovieLoftSectionNative.ICurve, IAutoMovieGeometryError, null> {
  if (declares(inputs)) {
    const input: IAutoMovieResult<IAutoMovieViewChain.IFieldInput, IAutoMovieGeometryError, null> = valued(inputs);
    if (!input.success) return input;
    const points: IAutoMovieResult<IAutoMovieViewChain.ISection, IAutoMovieGeometryError, null> = section(input.value);
    if (!points.success) return points;
    const phases: IAutoMovieResult<Reader, IAutoMovieGeometryError, null> = reader(input.value);
    if (!phases.success) return phases;
    return {
      success: true,
      value: { point: chainPoint(points.value), phase: chainPhase(phases.value) },
    };
  }
  const geometry: IAutoMovieResult<IAutoMovieViewConic.ICurve, IAutoMovieGeometryError, null> = prepare(inputs);
  if (!geometry.success) return geometry;
  return { ...geometry, value: { point: pointFrom(geometry.value), phase: phaseFrom(geometry.value) } };
}
