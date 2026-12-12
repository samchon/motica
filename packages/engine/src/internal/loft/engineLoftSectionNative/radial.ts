import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftSectionNative,
  IAutoMovieLoftViewRead,
  IAutoMoviePolarSector,
  IAutoMovieResult,
  IAutoMovieViewChain,
  IAutoMovieViewConic,
} from "@automovie/interface";

import type { Reader } from "./Reader";
import { declares } from "./declares";
import { locate } from "./locate";
import { met } from "./met";
import { prepare } from "./prepare";
import { reader } from "./types/reader";
import { valued } from "./valued";

/** Prepare a native section's radius jet reader. */
export function radial(
  inputs: IAutoMovieLoftViewRead.IValues,
): IAutoMovieResult<IAutoMovieLoftSectionNative.Reader<IAutoMoviePolarSector.Jet>, IAutoMovieGeometryError, null> {
  if (declares(inputs)) {
    const mapped: IAutoMovieResult<IAutoMovieViewChain.IFieldInput, IAutoMovieGeometryError, null> = valued(inputs);
    if (!mapped.success) return mapped;
    const read: IAutoMovieResult<Reader, IAutoMovieGeometryError, null> = reader(mapped.value);
    if (!read.success) return read;
    return {
      ...read,
      value(phi: number): IAutoMovieResult<IAutoMoviePolarSector.Jet, IAutoMovieGeometryError, null> {
        const at: IAutoMovieResult<IAutoMovieViewChain.IReading, IAutoMovieGeometryError, null> = met(read.value, phi);
        if (!at.success) return at;
        const radial: IAutoMovieViewChain.IReading["radial"] = at.value.radial;
        return { ...at, value: [radial[0], radial[2], radial[5]] };
      },
    };
  }
  const geometry: IAutoMovieResult<IAutoMovieViewConic.ICurve, IAutoMovieGeometryError, null> = prepare(inputs);
  if (!geometry.success) return geometry;
  return {
    ...geometry,
    value(phi: number): IAutoMovieResult<IAutoMoviePolarSector.Jet, IAutoMovieGeometryError, null> {
      const at: IAutoMovieResult<IAutoMovieViewConic.IRay, IAutoMovieGeometryError, null> = locate(geometry.value, phi);
      return at.success ? { ...at, value: at.value.radial } : at;
    },
  };
}
