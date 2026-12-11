import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftSectionNative,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanCalibratedValue } from "./humanCalibratedValue";

/** Prepare a total phase reader for a station of a calibrated body. */
export function humanCalibratedSection<T>(
  section: IAutoMovieResult<IAutoMovieLoftSectionNative.Reader<T>, IAutoMovieGeometryError, null>,
): (phase: number) => T {
  const read: IAutoMovieLoftSectionNative.Reader<T> = humanCalibratedValue(section);
  return (phase: number): T => humanCalibratedValue(read(phase));
}
