import type {
  IAutoMovieConicFieldJet,
  IAutoMovieGeometryError,
  IAutoMovieViewConic,
  IAutoMovieViewSectionField,
} from "@automovie/interface";

import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import { AD } from "../engineConicFieldJet/AD";
import { fromStation } from "../engineConicFieldJet/fromStation";
import { source as prepareSource } from "../engineConicPreparation/source";
import { primal } from "../engineViewConic/primal";

/**
 * Prepare extent and effective shoulder jets at one regular station.
 *
 * Each quarter supplies `[value, first, second]` over the station in
 * millimetres. Each invalid input contributes its field and quarter
 * diagnostic.
 */
export function prepare(
  extents: readonly IAutoMovieViewSectionField.IStationJet[],
  shoulders: readonly IAutoMovieViewSectionField.IStationJet[],
): IAutoMovieViewSectionField.IPreparation {
  const errors: IAutoMovieGeometryError[] = [];
  if (extents.length !== 4)
    invalid("$input.extents", extents, "A regular section field needs four positive extent 2-jets.");
  if (shoulders.length !== 4)
    invalid("$input.shoulders", shoulders, "A regular section field needs four shoulder 2-jets inside (0,1).");
  for (const [q, extent] of extents.entries())
    if (extent[0] <= 0)
      invalid(`$input.extents[${q}]`, extent, `A regular section field needs a positive extent ${q} 2-jet.`);
  for (const [q, shoulder] of shoulders.entries())
    if (shoulder[0] <= 0 || shoulder[0] >= 1)
      invalid(`$input.shoulders[${q}]`, shoulder, `A regular section field needs a shoulder ${q} 2-jet inside (0,1).`);
  if (errors.length !== 0) return { success: false, value: null, errors };
  const e: IAutoMovieConicFieldJet.IJet[] = extents.map(fromStation);
  const r: IAutoMovieConicFieldJet.IJet[] = shoulders.map(fromStation);
  const source: IAutoMovieViewConic.ICurve<IAutoMovieConicFieldJet.IJet> =
    prepareSource(e, r);
  if (source.failure !== null) return refuseGeometry("surface", source.failure);
  return {
    success: true,
    value: { source, geometry: primal(AD, source) },
  };

  function invalid(path: string, value: unknown, reason: string): void {
    errors.push(...refuseGeometry("surface", reason, { path, value }).errors);
  }
}
