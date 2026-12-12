import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import { readMissingGeometryRefusal } from "../test/engine/geometry/readMissingGeometryRefusal";
import type { IAutoMovieConstructionSkinCut, IAutoMovieSolidSurface } from "@automovie/interface";


import { sectionConstructionComposedEnd } from "./sectionConstructionComposedEnd";

describe("sectionConstructionComposedEnd", () => {
  // The unit cylinder (cos v, sin v, u).
  const cylinder: IAutoMovieSolidSurface = {
    name: "child",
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
  // A cut standing at 10 + 2 sin ψ with its two derivatives.
  const cut: IAutoMovieConstructionSkinCut.ICut = {
    reach: { minimum: 8, maximum: 12 },
    at: (psi: number) => ({
      success: true,
      value: { station: 10 + 2 * Math.sin(psi), first: 2 * Math.cos(psi), second: -2 * Math.sin(psi) },
    }),
  };
  const near = (actual: readonly number[], expected: readonly number[]): void =>
    actual.forEach((v, i) => assert.ok(Math.abs(v - expected[i]!) < 1e-12, `${i}: ${v} vs ${expected[i]}`));

  test("points the axis along the stations into the kept side", () => {
    const up = sectionConstructionComposedEnd("arm", cylinder, cut, 1, 8);
    assert.ok(up.success);
    near(up.value.axis, [0, 0, 1]);
    assert.equal(up.value.name, "arm");
    const down = sectionConstructionComposedEnd("arm", cylinder, cut, -1, 8);
    assert.ok(down.success);
    near(down.value.axis, [0, 0, -1]);
  });

  test("reads the cut's section point with its phase derivatives", () => {
    const made = sectionConstructionComposedEnd("arm", cylinder, cut, 1, 8);
    assert.ok(made.success);
    const psi: number = 0.7;
    const at = requireGeometryValue(made.value.at(psi));
    near(at.point, [Math.cos(psi), Math.sin(psi), 10 + 2 * Math.sin(psi)]);
    near(at.first, [-Math.sin(psi), Math.cos(psi), 2 * Math.cos(psi)]);
    assert.ok(at.second !== undefined);
    near(at.second, [-Math.cos(psi), -Math.sin(psi), -2 * Math.sin(psi)]);
  });

  test("refuses stations without a mean direction", () => {
    const flat: IAutoMovieSolidSurface = {
      ...cylinder,
      jet: (u: number, v: number) => ({
        success: true,
        value: { ...requireGeometryValue(cylinder.jet(u, v)), u: [0, 0, 0] },
      }),
    };
    assert.equal(
      readMissingGeometryRefusal(sectionConstructionComposedEnd("arm", flat, cut, 1, 8)),
      "the stations of arm have no mean direction across its section",
    );
  });
});
