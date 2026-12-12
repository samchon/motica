import type { IAutoMovieMesh } from "@automovie/interface";

import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import { admitTriangleIndicesOf } from "./admitTriangleIndicesOf";

/** Read indexed or unindexed triangle ordinals for a required mesh. */
export function triangleIndicesOf(
  mesh: IAutoMovieMesh,
  label: string,
): number[] {
  const result = admitTriangleIndicesOf(mesh, label);
  if (!result.success) throw new Error(readGeometryFailureReason(result));
  return result.value;
}
