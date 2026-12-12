import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftChain,
  IAutoMovieLoftSectionConnectSpanMixed,
  IAutoMovieLoftSectionJet,
  IAutoMovieLoftSectionNative,
  IAutoMovieResult,
} from "@automovie/interface";

import { read } from "../engineLoftSectionBoundary/read";
import { jet as sectionJet } from "../engineLoftSectionNative/jet";
import { jets } from "../engineLoftViewRead/jets";
import type { Owner } from "./Owner";
import type { Weight } from "./Weight";
import { withSectionReading } from "../withSectionReading";
import { familyJet } from "./familyJet";
import { jetProduct } from "./jetProduct";
import { nativeJet } from "./nativeJet";
import { otherJet } from "./otherJet";
import { present } from "./present";
import { owner } from "./types/owner";
import { weight } from "./types/weight";

/**
 * Prepare the second-order section jet reader at a station.
 *
 * Returns `null` for a chain without explicit section sources or a station
 * without an owner.
 */
export function jet(
  chain: IAutoMovieLoftChain,
  station: number,
): IAutoMovieResult<IAutoMovieLoftSectionNative.Reader<IAutoMovieLoftSectionJet> | null, IAutoMovieGeometryError, null> {
  if (!present(chain)) return { success: true, value: null };
  const admitted = owner(chain, station);
  if (!admitted.success) return admitted;
  const selected: Owner | null = admitted.value;
  if (selected === null) return { success: true, value: null };
  if (selected.kind === "source")
    return withSectionReading(jets(selected.data, station), sectionJet);
  if (selected.kind === "family") return familyJet(selected.field);
  if (selected.span.kind === "native")
    return withSectionReading(read(selected.span.law, station), sectionJet);
  const mixed: IAutoMovieLoftSectionConnectSpanMixed = selected.span;
  const measured: ReturnType<typeof weight> = weight(mixed, station);
  if (!measured.success) return measured;
  const w: Weight = measured.value;
  if (
    w[0] === 0 &&
    mixed.basis.kind === "endpoint" &&
    station === mixed.basis.binding.station
  )
    return familyJet(mixed.basis.field);
  // A weight held at one end, flat, reads that law alone: its station derivatives carry no blend term.
  if (w[1] === 0 && w[2] === 0 && w[3] === 0) return nativeJet(mixed, station);
  const other: ReturnType<typeof otherJet> = otherJet(
    mixed,
    station,
  );
  if (!other.success || (w[0] === 0 && w[2] === 0 && w[3] === 0)) return other;
  const native: ReturnType<typeof nativeJet> = nativeJet(
    mixed,
    station,
  );
  return withSectionReading(native, (on: IAutoMovieLoftSectionNative.Reader<IAutoMovieLoftSectionJet>) =>
    withSectionReading(other, (off: IAutoMovieLoftSectionNative.Reader<IAutoMovieLoftSectionJet>) => ({
      success: true,
      value: (phi: number): IAutoMovieResult<IAutoMovieLoftSectionJet, IAutoMovieGeometryError, null> =>
        withSectionReading(on(phi), (a: IAutoMovieLoftSectionJet) =>
          withSectionReading(off(phi), (b: IAutoMovieLoftSectionJet) => ({
            success: true,
            value: jetProduct(a, b, w),
          })),
        ),
    })),
  );
}
