import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { admitMaterialParticle } from "./admitMaterialParticle";

describe("admitMaterialParticle", () => {
  test("admits a free particle between the fixed ends", () => {
    // Ten particles with two fixed at each end leave 2..7 free.
    for (const particle of [2, 5, 7])
      assert.ok(admitMaterialParticle(particle, 10, 2, new Set([4])).success);
  });

  test("refuses a fixed end, a reserved particle and a fractional index", () => {
    for (const particle of [1, 8, 4, 2.5]) {
      const checked = admitMaterialParticle(particle, 10, 2, new Set([4]));
      assert.ok(!checked.success, `particle ${particle}`);
      assert.deepEqual([checked.errors[0]?.axis, checked.errors[0]?.value], ["particle", particle]);
    }
  });
});
