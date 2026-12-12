import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeBicycle } from "../../vehicles/AutoMovieArchetypeBicycle";
import { vehicleBicycleArchetype } from "./vehicleBicycleArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function near(actual: number, expected: number, tolerance: number = 1e-9): void {
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} is not ${expected}`);
}

describe("vehicleBicycleArchetype", (): void => {
  // Midpoint draws: a 0.687 m wheel, a 72.5 degree head and a 47.5 mm offset.
  const bicycle = requireArchetypeFixture(AutoMovieArchetypeBicycle.create());
  const sheet = vehicleBicycleArchetype(bicycle);

  test("spans axle to axle with its root ahead of the rear axle", (): void => {
    assert.equal(sheet.type, "two-wheel");
    const front: number = bicycle.affordance("frontSpin").frame.translation.z;
    const rear: number = bicycle.affordance("rearSpin").frame.translation.z;
    near(sheet.wheelbase, front - rear);
    near(sheet.rear, -rear);
    assert.ok(sheet.rear > 0 && sheet.rear < sheet.wheelbase);
  });

  test("rolls both wheels on their spins at the axle's height above the ground", (): void => {
    const radius: number = 0.687 / 2;
    assert.equal(sheet.wheels?.length, 2);
    for (const [k, spin] of (["frontSpin", "rearSpin"] satisfies AutoMovieArchetypeBicycle.Affordance[]).entries()) {
      const wheel = sheet.wheels?.[k];
      assert.ok(wheel !== undefined, spin);
      assert.equal(wheel.spin, spin);
      near(wheel.radius, radius);
    }
  });

  test("rakes its steering axis by the head angle's complement", (): void => {
    near(sheet.caster, 90 - 72.5);
    assert.equal(sheet.lean, AutoMovieArchetypeBicycle.LEAN);
  });

  test("drives the rear wheel from the crank by the given gears, 34 to 17 unless told", (): void => {
    assert.deepEqual(sheet.chain, { crank: "crank", driven: "rearSpin", gears: [{ chainring: 34, sprocket: 17 }] });
    const gears = [
      { chainring: 50, sprocket: 11 },
      { chainring: 34, sprocket: 28 },
    ];
    assert.equal(vehicleBicycleArchetype(bicycle, gears).chain?.gears, gears);
  });
});
