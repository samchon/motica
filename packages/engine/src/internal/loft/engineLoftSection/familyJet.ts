import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftSectionJet,
  IAutoMovieLoftSectionLegacy,
  IAutoMovieLoftSectionNative,
  IAutoMovieResult,
} from "@automovie/interface";

import { jet as legacyJet } from "../engineLoftSectionLegacy/jet";
import { jet as nativeJet } from "../engineLoftSectionNative/jet";
import type { Family } from "./Family";

/** Read a retained endpoint family's complete local jet. */
export function familyJet(
  field: Family,
): IAutoMovieResult<IAutoMovieLoftSectionNative.Reader<IAutoMovieLoftSectionJet>, IAutoMovieGeometryError, null> {
  if (field.kind === "native") return nativeJet(field.inputs);
  const basis: IAutoMovieLoftSectionLegacy.IPrepared = {
    kind: "jet",
    order: field.order,
    rows: field.rows,
  };
  return {
    success: true,
    value: (phi: number): IAutoMovieResult<IAutoMovieLoftSectionJet, IAutoMovieGeometryError, null> =>
      ({ success: true, value: legacyJet(basis, phi) }),
  };
}
