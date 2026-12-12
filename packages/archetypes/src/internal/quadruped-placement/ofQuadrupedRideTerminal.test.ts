import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { ofQuadrupedRideTerminal } from "./ofQuadrupedRideTerminal";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

// A fore limb whose last bar runs from 0.3 m down to the ground and forward,
// along (0, -0.6, 0.8).
const CHAIN: readonly IAutoMovieVector3[] = [
  { x: 0.2, y: 1.5, z: 0.5 },
  { x: 0.2, y: 1.1, z: 0.45 },
  { x: 0.2, y: 0.7, z: 0.55 },
  { x: 0.2, y: 0.3, z: 0.5 },
  { x: 0.2, y: 0.12, z: 0.74 },
];
const RADIUS = 0.025;
const HEIGHT = 0.1;
// A half turn about +X: the bar runs up and back instead, along (0, 0.6, -0.8).
const FLIPPED = { x: 1, y: 0, z: 0, w: 0 };

function near(actual: number, expected: number): void {
  assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} is not ${expected}`);
}

describe("ofQuadrupedRideTerminal", (): void => {
  const pastern: IAutoMovieModelPart | undefined = requireArchetypeFixture(AutoMovieArchetypeHorse.create()).parts.find(
    (part: IAutoMovieModelPart): boolean => part.id === "leftForePastern",
  );
  assert.ok(pastern !== undefined, "the horse has a left fore pastern");
  const bar = (type: "capsule" | "cylinder"): IAutoMovieModelPart => ({
    ...pastern,
    geometry: { type: "primitive", shape: { type, radius: RADIUS, height: HEIGHT } },
  });
  function binding(type: "capsule" | "cylinder") {
    return requireArchetypeFixture(ofQuadrupedRideTerminal("leftFore", CHAIN, bar(type), undefined, "horse"));
  }

  test("clears a downward bar by its radius alone, and reuses that support", (): void => {
    const capsule = binding("capsule");
    const end = capsule(undefined, false);
    near(end.clearance, RADIUS);
    assert.equal(capsule(undefined, false), end);
    // A cylinder's rim reaches as far below as its radius across the horizontal.
    near(binding("cylinder")(undefined, false).clearance, RADIUS * 0.8);
  });

  test("adds the bar's height by how far a turn points it up", (): void => {
    near(binding("capsule")(FLIPPED, false).clearance, 0.6 * HEIGHT + RADIUS);
    near(
      binding("cylinder")(FLIPPED, true).clearance,
      0.6 * HEIGHT + 0.8 * RADIUS,
    );
  });

  test("reads the clearance along a tilted surface's normal", (): void => {
    // Normal (0, 0.6, 0.8): the bar rises 0.28 along it and is 0.96 across it.
    const normal = { x: 0, y: 0.6, z: 0.8 };
    near(binding("capsule")(undefined, false, normal).clearance, 0.28 * HEIGHT + RADIUS);
    near(
      binding("cylinder")(undefined, false, normal).clearance,
      0.28 * HEIGHT + 0.96 * RADIUS,
    );
  });

  test("refuses a terminal that is not a capsule or cylinder bar", (): void => {
    for (const terminal of [undefined, {
          ...pastern,
          geometry: { type: "primitive", shape: { type: "box", width: 0.1, height: 0.1, depth: 0.1 } } as const,
    }]) {
      const refused = ofQuadrupedRideTerminal("rightHind", CHAIN, terminal, undefined, "horse");
      assert.ok(!refused.success);
      assert.equal(refused.value, null);
      assert.deepEqual(refused.errors.map(({ path, reason }) => [path, reason]), [
        ["$input.animal.limbs.rightHind.terminal", "The rightHind terminal solid is not a rigid bar"],
      ]);
    }
  });
});
