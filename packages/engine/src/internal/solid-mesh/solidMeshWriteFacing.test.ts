import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidMesh, IAutoMovieSolidSurface } from "@automovie/interface";

import { solidMeshCreate } from "./solidMeshCreate";
import { solidMeshWriteFacing } from "./solidMeshWriteFacing";

// A cylinder of radius one about z; chart (u, v) is (angle, height).
const CYLINDER: IAutoMovieSolidSurface = {
  name: "cylinder",
  orientation: 1,
  jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({ success: true, value: {
    p: [Math.cos(u), Math.sin(u), v],
    u: [-Math.sin(u), Math.cos(u), 0],
    v: [0, 0, 1],
    uu: [-Math.cos(u), -Math.sin(u), 0],
    uv: [0, 0, 0],
    vv: [0, 0, 0],
  } }),
};

describe("solidMeshWriteFacing", (): void => {
  test("sums the unit outward directions at the three chart points", (): void => {
    const mesh: IAutoMovieSolidMesh.IMesh = solidMeshCreate();
    mesh.coordinates.push(0, 0, 0, 0, Math.PI / 2, 0, 0, Math.PI, 5);
    const faced = solidMeshWriteFacing(mesh, CYLINDER, [0, 1, 2]);
    assert.ok(faced.success);
    const facing = faced.value;
    assert.ok(Math.abs(facing[0]) < 1e-15, String(facing));
    assert.ok(Math.abs(facing[1] - 1) < 1e-15, String(facing));
    assert.equal(facing[2], 0);
  });

  test("a vanishing outward direction contributes nothing", (): void => {
    const flat: IAutoMovieSolidSurface = {
      ...CYLINDER,
      jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => {
        const sample = CYLINDER.jet(u, v);
        assert.ok(sample.success);
        return { ...sample, value: { ...sample.value, v: u === 0 ? [0, 0, 0] : [0, 0, 1] } };
      },
    };
    const mesh: IAutoMovieSolidMesh.IMesh = solidMeshCreate();
    mesh.coordinates.push(0, 0, 0, 0, Math.PI, 0, 0, Math.PI, 1);
    const faced = solidMeshWriteFacing(mesh, flat, [0, 1, 2]);
    assert.ok(faced.success);
    const facing = faced.value;
    assert.ok(Math.abs(facing[0] + 2) < 1e-15 && Math.abs(facing[1]) < 1e-15, String(facing));
  });
});
