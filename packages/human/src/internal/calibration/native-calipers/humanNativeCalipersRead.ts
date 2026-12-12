import {
  AutoMovieEngineLoftViewRead,
  AutoMovieEngineLoftViewSource,
} from "@automovie/engine";
import type { IAutoMovieViewPart } from "@automovie/interface";

import type { AutoMovieHumanNativeCalipers } from "../../../generation/AutoMovieHumanNativeCalipers";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Read a declared caliper on its actual native source and owned domain.
 *
 * @evidence contracts/development/implementation.md#principled-implementation Native scalar preparation/read supplies the actual opposite signed-support distances; depth and breadth are their sums in physical mm.
 * @evidence contracts/development/implementation.md#clear-and-simple-structure One native-source admission precedes one site read.
 * @evidence contracts/development/implementation.md#prohibited-implementation-shortcuts A site outside the actual kept source domain, malformed source or unavailable scalar is refused, never replaced by another family's target or extrapolation.
 * @evidence contracts/development/common.md#meaningful-documentation Bare conic-wall calipers exclude independent relief features and clinical tape/posture claims.
 * @evidence contracts/development/implementation.md#efficient-algorithms Existing linear source preparation plus its bounded scalar reads; no loft or mesh is built.
 * @evidenceExclude contracts/development/implementation.md#reuse-equivalent-work This narrow pure read has no cross-call cache; the caller owns its immutable source bank.
 * @evidence contracts/development/implementation.md#bound-retention-and-release-resources Scalar preparation has call lifetime and only two physical calipers are returned.
 */
export function humanNativeCalipersRead(
  part: IAutoMovieViewPart,
  station: number,
): IReadResult {
  if (station < part.stations[0]! || station > part.stations.at(-1)!)
    throw new Error(
      part.name +
        " caliper site " +
        station +
        " is outside its actual source domain",
    );
  const prepared = AutoMovieEngineLoftViewSource.create(part);
  if (prepared === null || !prepared.success)
    throw new Error("native caliper source unavailable: " + part.name);
  const valuesResult = AutoMovieEngineLoftViewRead.values(
    prepared.value,
    station,
  );
  if (!valuesResult.success) throw new Error(humanResultReason(valuesResult));
  const values = valuesResult.value;
  return {
    depth: values.extents[0]! + values.extents[2]!,
    breadth: values.extents[1]! + values.extents[3]!,
  };
}

type IReadResult = AutoMovieHumanNativeCalipers.IReadResult;
