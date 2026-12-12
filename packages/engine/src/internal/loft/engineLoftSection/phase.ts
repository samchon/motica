import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftChain,
  IAutoMovieLoftSectionConnectSpanMixed,
  IAutoMovieLoftSectionNative,
  IAutoMovieLoftSectionPhase,
  IAutoMovieResult,
} from "@automovie/interface";

import { values as boundaryValues } from "../engineLoftSectionBoundary/values";
import { phase as sectionPhase } from "../engineLoftSectionNative/phase";
import { values as viewValues } from "../engineLoftViewRead/values";
import type { Owner } from "./Owner";
import type { Weight } from "./Weight";
import { withSectionReading } from "../withSectionReading";
import { familyPhase } from "./familyPhase";
import { nativePhase } from "./nativePhase";
import { otherPhase } from "./otherPhase";
import { phaseProduct } from "./phaseProduct";
import { present } from "./present";
import { owner } from "./types/owner";
import { weight } from "./types/weight";

/**
 * Prepare the section phase reader at a station.
 *
 * Returns `null` for a chain without explicit section sources or a station
 * without an owner.
 */
export function phase(
  chain: IAutoMovieLoftChain,
  station: number,
): IAutoMovieResult<IAutoMovieLoftSectionNative.Reader<IAutoMovieLoftSectionPhase> | null, IAutoMovieGeometryError, null> {
  if (!present(chain)) return { success: true, value: null };
  const admitted = owner(chain, station);
  if (!admitted.success) return admitted;
  const selected: Owner | null = admitted.value;
  if (selected === null) return { success: true, value: null };
  if (selected.kind === "source")
    return withSectionReading(viewValues(selected.data, station), sectionPhase);
  if (selected.kind === "family") return familyPhase(selected.field);
  const span: Owner & { kind: "span" } = selected;
  if (span.span.kind === "native")
    return withSectionReading(boundaryValues(span.span.law, station), sectionPhase);
  const mixed: IAutoMovieLoftSectionConnectSpanMixed = span.span;
  const measured: ReturnType<typeof weight> = weight(mixed, station);
  if (!measured.success) return measured;
  const w: Weight = measured.value;
  if (
    w[0] === 0 &&
    mixed.basis.kind === "endpoint" &&
    station === mixed.basis.binding.station
  )
    return familyPhase(mixed.basis.field);
  if (w[1] === 0) return nativePhase(mixed, station);
  const other: ReturnType<typeof otherPhase> = otherPhase(
    mixed,
    station,
  );
  if (w[0] === 0 || !other.success) return other;
  const native: ReturnType<typeof nativePhase> = nativePhase(
    mixed,
    station,
  );
  return withSectionReading(native, (on: IAutoMovieLoftSectionNative.Reader<IAutoMovieLoftSectionPhase>) =>
    withSectionReading(other, (off: IAutoMovieLoftSectionNative.Reader<IAutoMovieLoftSectionPhase>) => ({
      success: true,
      value: (phi: number): IAutoMovieResult<IAutoMovieLoftSectionPhase, IAutoMovieGeometryError, null> =>
        withSectionReading(on(phi), (a: IAutoMovieLoftSectionPhase) =>
          withSectionReading(off(phi), (b: IAutoMovieLoftSectionPhase) => ({
            success: true,
            value: phaseProduct(a, b, w),
          })),
        ),
    })),
  );
}
