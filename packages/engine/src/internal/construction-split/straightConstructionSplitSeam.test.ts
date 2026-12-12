import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import { readMissingGeometryRefusal } from "../test/engine/geometry/readMissingGeometryRefusal";
import type { AutoMovieVector3Tuple, IAutoMovieSolidSurface } from "@automovie/interface";


import { straightConstructionSplitSeam } from "./straightConstructionSplitSeam";

describe("straightConstructionSplitSeam", () => {
  // The unit cylinder (cos v, sin v, u).
  const host: IAutoMovieSolidSurface = {
    name: "host",
    orientation: 1,
    jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({
      success: true,
      value: {
        p: [Math.cos(v), Math.sin(v), u],
        u: [0, 0, 1],
        v: [-Math.sin(v), Math.cos(v), 0],
        uu: [0, 0, 0],
        uv: [0, 0, 0],
        vv: [-Math.cos(v), -Math.sin(v), 0],
      },
    }),
  };
  const input = (end: number, normal: AutoMovieVector3Tuple, heading?: AutoMovieVector3Tuple) => ({
    host,
    station: 0,
    seam: { startPhaseRad: 0, endPhaseRad: end },
    normal,
    ...(heading === undefined ? {} : { heading }),
  });
  const near = (actual: readonly number[], expected: readonly number[]): void =>
    actual.forEach((v, i) => assert.ok(Math.abs(v - expected[i]!) < 1e-12, `${i}: ${v} vs ${expected[i]}`));

  test("runs the chord between the ring's two phases at unit speed", () => {
    const made = straightConstructionSplitSeam(input(Math.PI, [0, 0, 1]));
    assert.ok(made.success);
    near(made.value.ends[0], [1, 0, 0]);
    near(made.value.ends[1], [-1, 0, 0]);
    assert.ok(Math.abs(made.value.length - 2) < 1e-12);
    const mid = made.value.at(0.25);
    near(mid.point, [0.5, 0, 0]);
    near(mid.tangent, [-1, 0, 0]);
    assert.deepEqual(mid.bend, [0, 0, 0]);
  });

  test("clamps the share to the chord", () => {
    const made = straightConstructionSplitSeam(input(Math.PI, [0, 0, 1]));
    assert.ok(made.success);
    near(made.value.at(2).point, [-1, 0, 0]);
    near(made.value.at(-1).point, [1, 0, 0]);
  });

  test("stands the plane on the end normal, or on a heading turned to the normal's side", () => {
    const plain = straightConstructionSplitSeam(input(Math.PI, [0, 0, 1]));
    assert.ok(plain.success);
    near(plain.value.normal, [0, 1, 0]);
    const headed = straightConstructionSplitSeam(input(Math.PI, [0, 0, 1], [0, 0.5, -1]));
    assert.ok(headed.success);
    // The heading flips to (0, -1, 2) / √5, so the normal is e1 × e2 = (0, 2, 1) / √5.
    near(headed.value.normal, [0, 2 / Math.sqrt(5), 1 / Math.sqrt(5)]);
  });

  test("refuses coincident ends and a plane axis along the chord", () => {
    // The plane (v, 0, u) places phases 0 and 2 exactly on the x axis.
    const line: IAutoMovieSolidSurface = {
      ...host,
      jet: (u: number, v: number) => ({
        success: true,
        value: { ...requireGeometryValue(host.jet(u, v)), p: [v, 0, u] },
      }),
    };
    const along = (normal: AutoMovieVector3Tuple, heading?: AutoMovieVector3Tuple) => ({ ...input(2, normal, heading), host: line });
    assert.equal(
      readMissingGeometryRefusal(straightConstructionSplitSeam(input(0, [0, 0, 1]))),
      "the seam's ends coincide",
    );
    assert.equal(
      readMissingGeometryRefusal(straightConstructionSplitSeam(along([1, 0, 0]))),
      "the host end's normal runs along the chord, so no seam plane stands",
    );
    assert.equal(
      readMissingGeometryRefusal(straightConstructionSplitSeam(along([0, 0, 1], [2, 0, 0]))),
      "the seam's heading runs along the chord, so no seam plane stands",
    );
  });
});
