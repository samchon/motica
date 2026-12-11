import { humanCalibratedSection } from "../../result/humanCalibratedSection";
import {
  AutoMovieEngineLoftSectionNative,
  AutoMovieEngineLoftViewRead,
} from "@automovie/engine";
import type { IAutoMovieHumanFootSource } from "@automovie/interface";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Read the complete native field without building a temporary loft or
 * substituting missing jets.
 *
 * @evidence contracts/common.md#principled-implementation Separately requests values and actual physical2, then uses the public same-source native phase factories.
 * @evidence contracts/common.md#clear-and-simple-design A phase closure and optional jet closure expose only available capabilities.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Preserves the original derivative refusal instead of inferring zero or widening cap support.
 * @evidence contracts/common.md#meaningful-documentation Names the absent-derivative reason beside the value capability.
 * @evidence contracts/performance.md#efficient-algorithms Fixed four-quarter preparation precedes each bounded station query.
 * @evidence contracts/performance.md#reuse-equivalent-work Both closures retain the same prepared original station inputs.
 * @evidence contracts/performance.md#bound-retention-and-release-resources The caller owns station closures; no query cache persists.
 */
export function humanFootSourceAt(
  owner: IAutoMovieHumanFootSource.ISource,
  station: number,
): IAutoMovieHumanFootSource.IStation {
  if (owner.region !== undefined) return owner.region.at(station);
  if (owner.field === undefined)
    throw new Error("A direct original contact has no prepared native field");
  const valuesResult = AutoMovieEngineLoftViewRead.values(owner.field, station);
  if (!valuesResult.success) throw new Error(humanResultReason(valuesResult));
  const values = valuesResult.value;
  const jets = AutoMovieEngineLoftViewRead.jets(owner.field, station);
  return {
    phase: humanCalibratedSection(AutoMovieEngineLoftSectionNative.phase(values)),
    jet:
      !jets.success ? null : humanCalibratedSection(AutoMovieEngineLoftSectionNative.jet(jets.value)),
    unavailable: !jets.success ? humanResultReason(jets) : null,
  };
}
