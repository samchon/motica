import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeCar } from "../../vehicles/AutoMovieArchetypeCar";
import { vehicleCarArchetype } from "./vehicleCarArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function drawn(value: number | undefined, name: string): number {
  assert.ok(value !== undefined, `${name} is drawn`);
  return value;
}

describe("vehicleCarArchetype", (): void => {
  for (const kind of AutoMovieArchetypeCar.KINDS) {
    const car = requireArchetypeFixture(AutoMovieArchetypeCar.create({ kind }, 7));
    const sheet = vehicleCarArchetype(car);
    const wheelbase: number = drawn(car.dimensions.wheelbase, "wheelbase");

    test(`${kind}: steers by Ackermann through the wheel at the drawn ratio, locking at half the lock-to-lock turn`, (): void => {
      assert.equal(sheet.type, "ackermann");
      assert.equal(sheet.column, "wheel");
      assert.equal(sheet.ratio, drawn(car.dimensions.steeringRatio, "steeringRatio"));
      assert.equal(sheet.lock, (drawn(car.dimensions.lockTurns, "lockTurns") * 360) / 2);
    });

    test(`${kind}: centres its root between the axles and spans the front wheels' track`, (): void => {
      assert.equal(sheet.wheelbase, wheelbase);
      assert.equal(sheet.rear, wheelbase / 2);
      const left = car.affordance("frontLeftWheel").frame.translation.x;
      const right = car.affordance("frontRightWheel").frame.translation.x;
      assert.equal(sheet.track, Math.abs(left - right));
      assert.ok(sheet.track > 1.2 && sheet.track < 1.9, `${sheet.track}`);
    });

    test(`${kind}: rolls four wheels at half the wheel's diameter, steering only the front pair`, (): void => {
      const radius = drawn(car.dimensions.wheelDiameter, "wheelDiameter") / 2;
      assert.deepEqual(sheet.wheels, [
        { spin: "frontLeftSpin", steer: "frontLeftWheel", radius },
        { spin: "frontRightSpin", steer: "frontRightWheel", radius },
        { spin: "rearLeftSpin", radius },
        { spin: "rearRightSpin", radius },
      ]);
    });
  }
});
