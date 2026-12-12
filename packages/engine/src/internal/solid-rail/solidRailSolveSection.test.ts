import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidSurface } from "@automovie/interface";

import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import { solidRailSolveSection } from "./solidRailSolveSection";

/* The plane z = 0 charted by x and y, with x bounded to the domain. */
const plane = (domain: [number, number]): IAutoMovieSolidSurface => ({
  name: "plane",
  orientation: 1,
  domain,
  jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({ success: true, value: { p: [u, v, 0], u: [1, 0, 0], v: [0, 1, 0], uu: [0, 0, 0], uv: [0, 0, 0], vv: [0, 0, 0] } }),
});

describe("solidRailSolveSection", () => {
  test("meets the section plane at the width from the anchor", () => {
    // x = 0 and x^2 + y^2 = 4 from a start near y = 2.
    const x = requireGeometryValue(solidRailSolveSection(plane([-100, 100]), [0.1, 1.5], [0, 0, 0], [1, 0, 0], 2, 40, 1e-12));
    assert(x !== null);
    assert(Math.abs(x[0]) < 1e-12 && Math.abs(x[1] - 2) < 1e-12);
    // The start picks the branch.
    const below = requireGeometryValue(solidRailSolveSection(plane([-100, 100]), [0.1, -1.5], [0, 0, 0], [1, 0, 0], 2, 40, 1e-12));
    assert(below !== null && Math.abs(below[1] + 2) < 1e-12);
  });

  test("reports the zero input normal as a refused section plane", () => {
    const refused = solidRailSolveSection(plane([-100, 100]), [0.1, 1.5], [0, 0, 0], [0, 0, 0], 2, 40, 1e-12);
    assert.ok(!refused.success);
    assert.equal(refused.value, null);
    const [finding] = refused.errors;
    assert.equal(finding?.path, "$input.normal");
    assert.deepEqual(finding?.value, [0, 0, 0]);
    assert.match(finding?.fix ?? "", /finite, nonzero normal/);
  });

  test("finds no root for a parallel plane, a start off the domain or a root beyond it", () => {
    assert.equal(requireGeometryValue(solidRailSolveSection(plane([-100, 100]), [0.1, 1.5], [0, 0, 0], [0, 0, 1], 2, 40, 1e-12)), null);
    assert.equal(requireGeometryValue(solidRailSolveSection(plane([-100, 100]), [150, 1.5], [0, 0, 0], [1, 0, 0], 2, 40, 1e-12)), null);
    assert.equal(requireGeometryValue(solidRailSolveSection(plane([0.05, 100]), [0.1, 1.5], [0, 0, 0], [1, 0, 0], 2, 40, 1e-12)), null);
  });
});
