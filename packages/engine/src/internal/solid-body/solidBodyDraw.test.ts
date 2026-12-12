import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidBody, IAutoMovieSolidSurface } from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { solidBodyCreate } from "./solidBodyCreate";
import { solidBodyDraw } from "./solidBodyDraw";

function plane(name: string, z: number): IAutoMovieSolidSurface {
  return {
    name,
    orientation: 1,
    jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({ success: true, value: {
      p: [u, v, z], u: [1, 0, 0], v: [0, 1, 0], uu: [0, 0, 0], uv: [0, 0, 0], vv: [0, 0, 0],
    } }),
  };
}

describe("solidBodyDraw", (): void => {
  test("meshes every face of the body into its one mesh", (): void => {
    const body: IAutoMovieSolidBody.IBody = solidBodyCreate("pair", [
      { surface: plane("low", 0), stations: [0, 1], phases: [0, 1] },
      { surface: plane("high", 1), stations: [0, 1], phases: [0, 1] },
    ]);
    const draw = solidBodyDraw(body);
    assert.ok(draw.success);
    assert.equal(draw.value.length, 2);
    assert.deepEqual(body.mesh.owners.map((owner): string => owner.name), ["low", "high"]);
    const heights: Set<number> = new Set();
    for (let k: number = 2; k < body.mesh.positions.length; k += 3) heights.add(body.mesh.positions[k]!);
    assert.deepEqual([...heights].sort(), [0, 1]);
    assert.ok(body.mesh.indices.length >= 12);
  });

  test("an empty body draws nothing", (): void => {
    const body: IAutoMovieSolidBody.IBody = solidBodyCreate("empty", []);
    assert.deepEqual(solidBodyDraw(body), { success: true, value: [] });
    assert.deepEqual(body.mesh.indices, []);
  });

  test("retains the admitted face and original finding when another face is refused", (): void => {
    const refused = refuseGeometry("surface", "The declared chart has a collapsed derivative.", {
      path: "chart.jet", value: { u: 0, v: 0 },
    });
    const body: IAutoMovieSolidBody.IBody = solidBodyCreate("pair", [
      { surface: { ...plane("bad", 0), jet: () => refused }, stations: [0, 1], phases: [0, 1] },
      { surface: plane("good", 1), stations: [0, 1], phases: [0, 1] },
    ]);
    const draw = solidBodyDraw(body);
    assert.ok(!draw.success);
    assert.deepEqual(draw.errors, [{ ...refused.errors[0]!, face: "bad" }]);
    assert.deepEqual(draw.value[0], []);
    assert.equal(draw.value.length, 2);
    assert.deepEqual(body.mesh.owners.map((owner): string => owner.name), ["good"]);
    assert.ok(body.mesh.indices.length > 0);
  });
});
