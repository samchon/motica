import type {
  IAutoMovieSolidMesh,
} from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";

export function solidMeshEvaluate(
  mesh: IAutoMovieSolidMesh.IMesh,
  index: number,
): ReturnType<IAutoMovieSolidMesh.IOwner["point"]> {
  const offset: number = 3 * index;
  const owner: IAutoMovieSolidMesh.IOwner | undefined = mesh.owners[mesh.coordinates[offset]!];
  const u: number | undefined = mesh.coordinates[offset + 1];
  const v: number | undefined = mesh.coordinates[offset + 2];
  if (owner === undefined || u === undefined || v === undefined)
    return refuseGeometry("mesh", "No evaluating owner is registered for this vertex.", {
      path: "index", value: index,
    });
  return owner.point(u, v);
}
