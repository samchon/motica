import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { IQuadrupedEquipmentPlan } from "./IQuadrupedEquipmentPlan";
import { prepareQuadrupedEquipmentPlan } from "./prepareQuadrupedEquipmentPlan";
import { yokeQuadrupedEquipmentBearing } from "./yokeQuadrupedEquipmentBearing";

type Rod = Parameters<IQuadrupedEquipmentPlan["rod"]>;

// The neck runs (0, 0.6, 0.8) from its root, length 1; its dorsal normal is
// (0, 0.8, -0.6).
const RIG: Parameters<typeof yokeQuadrupedEquipmentBearing>[1] = {
  neck: { x: 0, y: 1, z: 0.4 },
  poll: { x: 0, y: 1.6, z: 1.2 },
  neckRadius: 0.12,
};

const YOKE: Parameters<typeof yokeQuadrupedEquipmentBearing>[2] = {
  radius: 0.03,
  neckAt: 0.5,
  clearance: 0.01,
};

function recording(): { plan: IQuadrupedEquipmentPlan; rods: Rod[] } {
  const rods: Rod[] = [];
  const plan: IQuadrupedEquipmentPlan = {
    ...prepareQuadrupedEquipmentPlan("ox"),
    rod: (...rod: Rod): boolean => {
      rods.push(rod);
      return true;
    },
  };
  return { plan, rods };
}

function laid(rods: readonly Rod[], k: number): Rod {
  const rod: Rod | undefined = rods[k];
  assert.ok(rod !== undefined, `rod ${k} is laid`);
  return rod;
}

function near(a: IAutoMovieVector3, b: IAutoMovieVector3): boolean {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.z - b.z)) <= 1e-12;
}

describe("yokeQuadrupedEquipmentBearing", (): void => {
  test("lays a rail on the neck's top, tangent to it, one beam diameter long about the station", (): void => {
    const { plan, rods } = recording();
    const beam: IAutoMovieVector3 = { x: 0, y: 1.8, z: 0.8 };
    yokeQuadrupedEquipmentBearing(plan, RIG, YOKE, beam, "#000000");
    assert.deepEqual(
      rods.map(([id]: Rod): string => id),
      ["yoke-bearing", "yoke-bearing-link"],
    );
    const [, radius, from, to, , clearance] = laid(rods, 0);
    assert.equal(radius, 0.03);
    assert.equal(clearance, 0.01);
    // Stations 0.47 and 0.53 along the neck, offset 0.15 along the normal.
    assert.ok(near(from, { x: 0, y: 1 + 0.282 + 0.12, z: 0.4 + 0.376 - 0.09 }));
    assert.ok(near(to, { x: 0, y: 1 + 0.318 + 0.12, z: 0.4 + 0.424 - 0.09 }));
    // Its middle links to the beam.
    const [, , start, end] = laid(rods, 1);
    assert.ok(near(start, { x: 0, y: (from.y + to.y) / 2, z: (from.z + to.z) / 2 }));
    assert.deepEqual(end, beam);
  });

  test("clamps the rail to the neck's length at either end", (): void => {
    for (const [neckAt, low, high] of [
      [0.01, 0, 0.04],
      [0.99, 0.96, 1],
    ] as const) {
      const { plan, rods } = recording();
      yokeQuadrupedEquipmentBearing(plan, RIG, { ...YOKE, neckAt }, { x: 0, y: 3, z: 0 }, "#000000");
      const [, , from, to] = laid(rods, 0);
      assert.ok(near(from, { x: 0, y: 1 + 0.6 * low + 0.12, z: 0.4 + 0.8 * low - 0.09 }), `${neckAt}`);
      assert.ok(near(to, { x: 0, y: 1 + 0.6 * high + 0.12, z: 0.4 + 0.8 * high - 0.09 }), `${neckAt}`);
    }
  });

  test("lays no link when the beam already lies on the rail's middle", (): void => {
    const first = recording();
    yokeQuadrupedEquipmentBearing(first.plan, RIG, YOKE, { x: 0, y: 3, z: 0 }, "#000000");
    const middle: IAutoMovieVector3 = laid(first.rods, 1)[2];
    const { plan, rods } = recording();
    yokeQuadrupedEquipmentBearing(plan, RIG, YOKE, middle, "#000000");
    assert.deepEqual(rods.map(([id]: Rod): string => id), ["yoke-bearing"]);
  });
});
