import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftViewRead,
  IAutoMovieLoftViewSource,
  IAutoMovieResult,
} from "@automovie/interface";

import { blend } from "./blend";
import { sampleLoftViewSource } from "./sampleLoftViewSource";
import { value } from "./value";

/** Read a view source's station values. */
export function values(
  source: IAutoMovieLoftViewSource.ISource,
  station: number,
): IAutoMovieResult<IAutoMovieLoftViewRead.IValues, IAutoMovieGeometryError, null> {
  return sampleLoftViewSource(
    source,
    station,
    value,
    (sample: number, sign: number): number => sample * sign,
    (first: number, second: number): number => first + second,
    blend,
  );
}
