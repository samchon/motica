import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidMesh, IAutoMovieSolidSurface } from "@automovie/interface";

import { solidMeshCreate } from "./solidMeshCreate";
import { solidMeshFace } from "./solidMeshFace";

function plane(orientation: 1 | -1): IAutoMovieSolidSurface {
  return {
    name: "plane",
    orientation,
    jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({ success: true, value: {
      p: [u, v, 0], u: [1, 0, 0], v: [0, 1, 0], uu: [0, 0, 0], uv: [0, 0, 0], vv: [0, 0, 0],
    } }),
  };
}

// Signed z areas of the emitted triangles.
function areas(mesh: IAutoMovieSolidMesh.IMesh): number[] {
  const p: number[] = mesh.positions;
  const out: number[] = [];
  for (let k: number = 0; k < mesh.indices.length; k += 3) {
    const a: number = 3 * mesh.indices[k]!;
    const b: number = 3 * mesh.indices[k + 1]!;
    const c: number = 3 * mesh.indices[k + 2]!;
    out.push(((p[b]! - p[a]!) * (p[c + 1]! - p[a + 1]!) - (p[b + 1]! - p[a + 1]!) * (p[c]! - p[a]!)) / 2);
  }
  return out;
}

function face(orientation: 1 | -1, inverted?: boolean): IAutoMovieSolidMesh.IFace {
  return { surface: plane(orientation), stations: [0, 0.5, 1], phases: [0, 0.5, 1], loops: [], inverted };
}

describe("solidMeshFace", (): void => {
  test("tiles an untrimmed plane face with triangles wound by its orientation", (): void => {
    for (const { input, sign } of [
      { input: face(1), sign: 1 },
      { input: face(-1), sign: -1 },
      { input: face(1, true), sign: -1 },
    ]) {
      const mesh: IAutoMovieSolidMesh.IMesh = solidMeshCreate();
      assert.ok(solidMeshFace(mesh, input).success);
      const signed: number[] = areas(mesh);
      assert.ok(signed.length > 0);
      assert.ok(signed.every((area: number): boolean => area * sign > 0), JSON.stringify(signed));
      assert.ok(Math.abs(signed.reduce((sum: number, area: number): number => sum + area, 0) - sign) <= 1e-12);
    }
  });

  test("registers the surface owner and each vertex's chart", (): void => {
    const mesh: IAutoMovieSolidMesh.IMesh = solidMeshCreate();
    assert.ok(solidMeshFace(mesh, face(1)).success);
    assert.deepEqual(mesh.owners.map((owner: IAutoMovieSolidMesh.IOwner): string => owner.name), ["plane"]);
    assert.equal(mesh.coordinates.length, mesh.positions.length);
    for (let k: number = 0; k < mesh.positions.length; k += 3) {
      assert.equal(mesh.coordinates[k], 0);
      assert.equal(mesh.positions[k], mesh.coordinates[k + 1]);
      assert.equal(mesh.positions[k + 1], mesh.coordinates[k + 2]);
    }
  });
});
