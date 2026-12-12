import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeBicycle } from "../../vehicles/AutoMovieArchetypeBicycle";
import { createBicycleArchetype } from "./createBicycleArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function near(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual} is not ${expected}`);
}

/**
 * The head of the fork, read back from the grips down a stem of the given
 * length, which climbs `90 - headAngle - 6` degrees above the horizontal.
 */
function head(
  bicycle: Extract<ReturnType<typeof createBicycleArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"],
  headAngle: number,
  stem: number,
): IAutoMovieVector3 {
  const grip: IAutoMovieVector3 = bicycle.affordance("leftGrip").frame.translation;
  const rise: number = ((90 - headAngle - 6) * Math.PI) / 180;
  return {
    x: 0,
    y: grip.y - stem * Math.sin(rise),
    z: grip.z - stem * Math.cos(rise),
  };
}

describe("createBicycleArchetype", (): void => {
  test("sets the front axle one fork offset ahead of the steering axis, on the wheel's radius", (): void => {
    for (const [headAngle, forkOffset, stem] of [
      [71, 0.04, 0.08],
      [72.5, 0.0475, 0.105],
      [74, 0.055, 0.13],
    ] satisfies [number, number, number][]) {
      const bicycle = requireArchetypeFixture(createBicycleArchetype({ headAngle, forkOffset, stem }));
      const axle: IAutoMovieVector3 = bicycle.affordance("frontSpin").frame.translation;
      const top: IAutoMovieVector3 = head(bicycle, headAngle, stem);
      const radians: number = (headAngle * Math.PI) / 180;
      // The steering axis runs down and forward along (0, -sin, cos); the
      // axle's distance from it is the 2D cross product with that direction.
      const dy: number = axle.y - top.y;
      const dz: number = axle.z - top.z;
      near(dz * Math.sin(radians) + dy * Math.cos(radians), forkOffset, `${headAngle} offset`);
      near(axle.y, bicycle.affordance("rearSpin").frame.translation.y, `${headAngle} level axles`);
    }
  });

  test("lands every drawn frame's wheelbase within a road bicycle's 0.95 to 1.06 m", (): void => {
    for (let seed: number = 1; seed <= 24; ++seed) {
      const bicycle = requireArchetypeFixture(createBicycleArchetype({}, seed));
      const wheelbase: number =
        bicycle.affordance("frontSpin").frame.translation.z -
        bicycle.affordance("rearSpin").frame.translation.z;
      assert.ok(wheelbase >= 0.95 && wheelbase <= 1.06, `seed ${seed}: ${wheelbase}`);
    }
  });

  test("holds the bars the reach ahead of the saddle's front, level with its top", (): void => {
    const bicycle = requireArchetypeFixture(createBicycleArchetype({ reach: 0.5, seatAngle: 73, saddleHeight: 0.7 }));
    const grip: IAutoMovieVector3 = bicycle.affordance("leftGrip").frame.translation;
    const saddle: IAutoMovieVector3 = bicycle.affordance("saddle").frame.translation;
    // The saddle affordance sits on the saddle's front.
    near(grip.z - saddle.z, 0.5, "reach");
    near(grip.y, saddle.y, "level");
    near(saddle.z, -0.7 * Math.cos((73 * Math.PI) / 180) + AutoMovieArchetypeBicycle.SADDLE / 2, "front");
  });

  test("moves the front axle forward with a slacker head or a longer offset", (): void => {
    const axle = (headAngle: number, forkOffset: number): number =>
      requireArchetypeFixture(createBicycleArchetype({ headAngle, forkOffset })).affordance("frontSpin").frame.translation.z;
    assert.ok(axle(71, 0.045) > axle(74, 0.045));
    assert.ok(axle(72.5, 0.055) > axle(72.5, 0.04));
  });
});
