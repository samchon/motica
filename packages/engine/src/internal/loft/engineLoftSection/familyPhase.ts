import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftSectionLegacy,
  IAutoMovieLoftSectionNative,
  IAutoMovieLoftSectionPhase,
  IAutoMovieResult,
  IAutoMovieViewSectionField,
} from "@automovie/interface";

import { phase as legacyPhase } from "../engineLoftSectionLegacy/phase";
import { phase as nativePhase } from "../engineLoftSectionNative/phase";
import type { Family } from "./Family";

/** Read a complete endpoint family's values without station derivatives. */
export function familyPhase(
  field: Family,
): IAutoMovieResult<IAutoMovieLoftSectionNative.Reader<IAutoMovieLoftSectionPhase>, IAutoMovieGeometryError, null> {
  // Point and derivative readers must keep the same declared native geometry.
  if (field.kind === "native")
    return nativePhase({
      extents: field.inputs.extents.map(
        (row: readonly number[]): number => row[0]!,
      ),
      shoulders: field.inputs.shoulders.map(
        (row: readonly number[]): number => row[0]!,
      ),
      ...(field.inputs.touch === undefined
        ? {}
        : {
            touch: field.inputs.touch.map(
              (row: readonly number[]): number => row[0]!,
            ),
          }),
      ...(field.inputs.splits === undefined
        ? {}
        : {
            splits: field.inputs.splits.map(
              (split: IAutoMovieViewSectionField.IStationJet[]): number[] =>
                split.map((row: readonly number[]): number => row[0]!),
            ),
          }),
      ...(field.inputs.pieces === undefined
        ? {}
        : {
            pieces: field.inputs.pieces.map(
              (
                pieces: IAutoMovieViewSectionField.IStationJet[][],
              ): number[][] =>
                pieces.map(
                  (split: IAutoMovieViewSectionField.IStationJet[]): number[] =>
                    split.map((row: readonly number[]): number => row[0]!),
                ),
            ),
          }),
    });
  const basis: IAutoMovieLoftSectionLegacy.IPrepared = {
    kind: "value",
    order: field.order,
    rows: [field.rows[0]],
  };
  return {
    success: true,
    value: (phi: number): IAutoMovieResult<IAutoMovieLoftSectionPhase, IAutoMovieGeometryError, null> =>
      ({ success: true, value: legacyPhase(basis, phi) }),
  };
}
