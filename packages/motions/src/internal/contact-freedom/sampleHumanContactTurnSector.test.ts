import assert from "node:assert/strict";
import { test } from "vitest";

import { sampleHumanContactTurnSector } from "./sampleHumanContactTurnSector";

test("refines a narrow admissible wrist interval between coarse swivel angles", () => {
  const [coarse, refined] = [...sampleHumanContactTurnSector({
    type: "slab",
    normal: { x: 0, y: 1, z: 0 },
    turn: { from: 45.95, to: 49.95 },
    bias: 46.25,
  })];
  const admits = (angle: number): boolean => 47 < angle && angle < 47.9;
  assert.ok(coarse && refined);
  assert.ok(!coarse.some(admits));
  assert.ok(refined.some(admits));
  assert.ok(refined.every((angle) => !coarse.includes(angle)));
});
