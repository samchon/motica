import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftSectionConnectSpanMixed,
  IAutoMovieLoftSectionJet,
  IAutoMovieLoftSectionNative,
  IAutoMovieResult,
} from "@automovie/interface";

import { read } from "../engineLoftSectionBoundary/read";
import { jet } from "../engineLoftSectionNative/jet";
import { jets } from "../engineLoftViewRead/jets";
import { withSectionReading } from "../withSectionReading";

/** Read a mixed span's native law jets at a station. */
export function nativeJet(
  span: IAutoMovieLoftSectionConnectSpanMixed,
  station: number,
): IAutoMovieResult<IAutoMovieLoftSectionNative.Reader<IAutoMovieLoftSectionJet>, IAutoMovieGeometryError, null> {
  return withSectionReading(
    span.native.kind === "view"
      ? jets(span.native, station)
      : read(span.native, station),
    jet,
  );
}
