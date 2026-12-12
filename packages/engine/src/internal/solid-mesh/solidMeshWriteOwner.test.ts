import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidMesh, IAutoMovieSolidSurface } from "@automovie/interface";

import { solidMeshCreate } from "./solidMeshCreate";
import { solidMeshWriteOwner } from "./solidMeshWriteOwner";

function jet(u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> {
  return { success: true, value: {
    p: [u, v, 7], u: [1, 0, 0], v: [0, 1, 0], uu: [0, 0, 0], uv: [0, 0, 0], vv: [0, 0, 0],
  } };
}

describe("solidMeshWriteOwner", (): void => {
  test("registers each surface name once and reuses its ordinal", (): void => {
    const mesh: IAutoMovieSolidMesh.IMesh = solidMeshCreate();
    const a: IAutoMovieSolidSurface = { name: "a", orientation: 1, jet };
    const b: IAutoMovieSolidSurface = { name: "b", orientation: 1, jet };
    assert.equal(solidMeshWriteOwner(mesh, a), 0);
    assert.equal(solidMeshWriteOwner(mesh, b), 1);
    assert.equal(solidMeshWriteOwner(mesh, { ...a, orientation: -1 }), 0);
    assert.deepEqual(mesh.owners.map((owner: IAutoMovieSolidMesh.IOwner): string => owner.name), ["a", "b"]);
  });

  test("the owner reads the surface point when present and the jet otherwise", (): void => {
    const mesh: IAutoMovieSolidMesh.IMesh = solidMeshCreate();
    const withPoint: IAutoMovieSolidSurface = {
      name: "point",
      orientation: 1,
      jet,
      point(this: IAutoMovieSolidSurface, u: number, v: number): ReturnType<IAutoMovieSolidMesh.IOwner["point"]> {
        return { success: true, value: [u + v, this.name.length, 0] };
      },
    };
    solidMeshWriteOwner(mesh, withPoint);
    solidMeshWriteOwner(mesh, { name: "jet", orientation: 1, jet });
    assert.deepEqual(mesh.owners[0]!.point(1, 2), { success: true, value: [3, 5, 0] });
    assert.deepEqual(mesh.owners[1]!.point(1, 2), { success: true, value: [1, 2, 7] });
  });
});
