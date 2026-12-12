import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidSurface } from "@automovie/interface";

import { createConstructionSkinCut } from "./createConstructionSkinCut";

// Unit cylinder x = cos(psi), y = u, z = sin(psi).
const CYLINDER: IAutoMovieSolidSurface = {
  name: "cylinder",
  orientation: 1,
  domain: [0, 10],
  period: 2 * Math.PI,
  jet(u: number, psi: number): ReturnType<IAutoMovieSolidSurface["jet"]> {
    const c = Math.cos(psi);
    const s = Math.sin(psi);
    return { success: true, value: {
      p: [c, u, s],
      u: [0, 1, 0],
      v: [-s, 0, c],
      uu: [0, 0, 0],
      uv: [0, 0, 0],
      vv: [-c, 0, -s],
    } };
  },
};

describe("createConstructionSkinCut", (): void => {
  test("solves the slanted plane cut u(psi) = 5 - 0.5 cos(psi) and its first and second phase derivatives", (): void => {
    // Plane F(p) = 0.5 * x + (y - 5) = 0 -> root on unit cylinder is u(psi) = 5 - 0.5 cos(psi),
    // u'(psi) = 0.5 sin(psi), u''(psi) = 0.5 cos(psi); reach over [0, 2*pi) is [4.5, 5.5]!
    const result = createConstructionSkinCut({
      surface: CYLINDER,
      stations: [0, 10],
      into: 1,
      samples: 16,
      planes: [{ point: [0, 5, 0], normal: [0.5, 1, 0] }],
    });
    assert.equal(result.success, true);
    if (!result.success) return;

    assert.ok(Math.abs(result.value.reach.minimum - 4.5) <= 1e-12);
    assert.ok(Math.abs(result.value.reach.maximum - 5.5) <= 1e-12);

    for (const psi of [0, 0.7, Math.PI / 2, 2.3]) {
      const reading = result.value.at(psi);
      assert.ok(reading.success);
      const { station: u, first: du, second: ddu } = reading.value;
      assert.ok(Math.abs(u - (5 - 0.5 * Math.cos(psi))) <= 1e-12, `u@${psi}: ${u}`);
      assert.ok(Math.abs(du - 0.5 * Math.sin(psi)) <= 1e-12, `du@${psi}: ${du}`);
      assert.ok(Math.abs(ddu - 0.5 * Math.cos(psi)) <= 1e-12, `ddu@${psi}: ${ddu}`);
    }
  });

  test("refuses empty planes, sample counts below 8, and planes missed across the station domain", (): void => {
    assert.equal(
      createConstructionSkinCut({
        surface: CYLINDER,
        stations: [0, 10],
        into: 1,
        samples: 16,
        planes: [],
      }).success,
      false,
    );
    assert.equal(
      createConstructionSkinCut({
        surface: CYLINDER,
        stations: [0, 10],
        into: 1,
        samples: 4,
        planes: [{ point: [0, 5, 0], normal: [0, 1, 0] }],
      }).success,
      false,
    );
    assert.equal(
      createConstructionSkinCut({
        surface: CYLINDER,
        stations: [0, 10],
        into: 1,
        samples: 8,
        planes: [{ point: [0, 20, 0], normal: [0, 1, 0] }],
      }).success,
      false,
    );
  });
});
