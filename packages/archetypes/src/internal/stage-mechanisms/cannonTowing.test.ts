import assert from "node:assert/strict";
import { test } from "vitest";
import { cannonTowing } from "./cannonTowing";
import { createCannonArchetype } from "./createCannonArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

test("tows a field gun on the axle midway between its wheel spins", (): void => {
  const gun = requireArchetypeFixture(createCannonArchetype({ kind: "fieldGun" }));
  const support = cannonTowing(gun);
  assert.equal(support.kind, "singleAxle");
  const left = gun.affordance("leftSpin").frame.translation;
  const right = gun.affordance("rightSpin").frame.translation;
  // The wheels sit mirrored about the centreline on one transverse line, so the axle is on the centreline at their height.
  assert.ok(left.x * right.x < 0);
  assert.ok(Math.hypot(support.axle.x, support.axle.y - left.y, support.axle.z - left.z) <= 1e-12);
  assert.ok(support.axle.y > 0);
});

test("refuses every gun but the two-wheel field gun", (): void => {
  for (const kind of ["navalGun", "mortar", "swivelGun"] satisfies ("navalGun" | "mortar" | "swivelGun")[])
    assert.throws(() => cannonTowing(requireArchetypeFixture(createCannonArchetype({ kind }))), RangeError);
});
