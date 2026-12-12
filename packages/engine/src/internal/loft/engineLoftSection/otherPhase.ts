import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftSectionConnectSpanMixed,
  IAutoMovieLoftSectionLegacy,
  IAutoMovieLoftSectionNative,
  IAutoMovieLoftSectionPhase,
  IAutoMovieResult,
} from "@automovie/interface";

import { phase as legacyPhase } from "../engineLoftSectionLegacy/phase";
import { phase as nativePhase } from "../engineLoftSectionNative/phase";
import { values } from "../engineLoftViewRead/values";
import { withSectionReading } from "../withSectionReading";
import { extension } from "./extension";

/**
 * Read a mixed span's opposite law at a station.
 *
 * It is the bound basis endpoint's quadratic extension or the view source it
 * names.
 */
export function otherPhase(
  span: IAutoMovieLoftSectionConnectSpanMixed,
  station: number,
): IAutoMovieResult<IAutoMovieLoftSectionNative.Reader<IAutoMovieLoftSectionPhase>, IAutoMovieGeometryError, null> {
  if (span.basis.kind === "view")
    return withSectionReading(values(span.basis, station), nativePhase);
  const basis: IAutoMovieLoftSectionLegacy.IPrepared = extension(
    span,
    station,
    0,
  );
  return {
    success: true,
    value: (phi: number): IAutoMovieResult<IAutoMovieLoftSectionPhase, IAutoMovieGeometryError, null> =>
      ({ success: true, value: legacyPhase(basis, phi) }),
  };
}
