import type { IAutoMovieSolidMesh, IAutoMovieSolidSurface } from "@automovie/interface";

import { solidMeshTessellatePoint } from "./solidMeshTessellatePoint";

export function solidMeshWriteOwner(
  mesh: IAutoMovieSolidMesh.IMesh,
  surface: IAutoMovieSolidSurface,
): number {
  const known: number = mesh.owners.findIndex(
    (o: IAutoMovieSolidMesh.IOwner): boolean => o.name === surface.name,
  );
  if (known >= 0) return known;
  mesh.owners.push({
    name: surface.name,
    point: (a: number, b: number): ReturnType<IAutoMovieSolidMesh.IOwner["point"]> => {
      const read: IAutoMovieSolidSurface["point"] = surface.point;
      return read === undefined
        ? solidMeshTessellatePoint(surface, a, b)
        : read.call(surface, a, b);
    },
  });
  return mesh.owners.length - 1;
}
