import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieArchetypeJumpRope } from "../../gym/AutoMovieArchetypeJumpRope";
import { AutoMovieArchetypeRowingMachine } from "../../gym/AutoMovieArchetypeRowingMachine";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/**
 * Exercise articulations retain their mechanical contact frames as they travel.
 *
 * Scenarios:
 * 1. Each slider moves its own contacts along the rail while the footrests stay fixed.
 * 2. A half revolution brings the cable crown below an unchanged handle axle.
 * 3. A cut loop longer than the stock cord refuses with its geometric finding.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the independent drive, axle and cable-length checks.
 * @evidence contracts/development/testing.md#behavioral-verification Articulates both stock models and reads their public material sites.
 * @evidence contracts/development/testing.md#independent-expectations Axial slides subtract travel only from Z, and a half-turn reflects the crown through the axle.
 */
test("The rower sliders and rope axle move only their real descendant sites", () => {
  const rowing = requireArchetypeFixture(AutoMovieArchetypeRowingMachine.create({ legs: "standard" }));
  const shifted = requireArchetypeFixture(rowing.articulate({ seatTravel: 0.3, handleTravel: 0.55 }));
  for (const [site, travel] of [["seat", 0.3], ["leftGrip", 0.55], ["rightGrip", 0.55], ["leftFoot", 0], ["rightFoot", 0]] as const) {
    const from = rowing.affordance(site).frame.translation;
    const to = shifted.affordance(site).frame.translation;
    assert.ok(Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z + travel) < 1e-9);
  }
  const rope = requireArchetypeFixture(AutoMovieArchetypeJumpRope.create({ swing: { separation: 0.48, reach: 0.93 } }));
  const turned = requireArchetypeFixture(rope.articulate({ ropeTurn: 180 }));
  const crown = rope.affordance("cordTop").frame.translation;
  const inverted = turned.affordance("cordTop").frame.translation;
  assert.ok(Math.hypot(inverted.x - crown.x, inverted.y + crown.y, inverted.z - crown.z) < 1e-9);
  assert.deepEqual(rope.affordance("leftGrip").frame, turned.affordance("leftGrip").frame);
  const oversize = AutoMovieArchetypeJumpRope.create({ cable: "10ft", swing: { separation: 0.5, reach: 3 } });
  assert.equal(oversize.success, false);
  if (!oversize.success) {
    assert.equal(oversize.value, null);
    assert.equal(oversize.errors[0]?.axis, "swing");
    assert.equal(oversize.errors[0]?.path, "$input.swing");
  }
});
