import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import { triangleIndicesFailure } from "./triangleIndicesFailure";

/** Require whole triangles whose indices belong to the admitted vertex range. */
export function validateTriangleIndices(
  indices: readonly number[],
  vertices: number,
  label: string,
): void {
  const failure = triangleIndicesFailure(indices, vertices, label);
  if (failure !== null) throw new Error(readGeometryFailureReason(failure));
}
