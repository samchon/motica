import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftSectionConnectSpanMixed,
  IAutoMovieLoftSectionJet,
  IAutoMovieLoftSectionLegacy,
  IAutoMovieLoftSectionNative,
  IAutoMovieResult,
} from "@automovie/interface";

import { jet as legacyJet } from "../engineLoftSectionLegacy/jet";
import { jet as nativeJet } from "../engineLoftSectionNative/jet";
import { jets } from "../engineLoftViewRead/jets";
import { withSectionReading } from "../withSectionReading";
import { extension } from "./extension";

/** Read a mixed span's opposite law jets at a station. */
export function otherJet(
  span: IAutoMovieLoftSectionConnectSpanMixed,
  station: number,
): IAutoMovieResult<IAutoMovieLoftSectionNative.Reader<IAutoMovieLoftSectionJet>, IAutoMovieGeometryError, null> {
  if (span.basis.kind === "view")
    return withSectionReading(jets(span.basis, station), nativeJet);
  const basis: IAutoMovieLoftSectionLegacy.IPrepared = extension(
    span,
    station,
    2,
  );
  return {
    success: true,
    value: (phi: number): IAutoMovieResult<IAutoMovieLoftSectionJet, IAutoMovieGeometryError, null> =>
      ({ success: true, value: legacyJet(basis, phi) }),
  };
}
