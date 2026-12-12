import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import { lanternPracticalLightConstruction } from "./lanternPracticalLightConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;
// The read lantern: 12 in tall, its bail raised to 16 in, a 5 1/4 in base, a
// 5 1/2 in globe 2 13/16 in across under a 2 3/8 in globe top; the fount is
// estimated 9 cm and the bail wire 3 mm.
const FOOT: number = 0.09;
const CROWN: number = FOOT + 5.5 * INCH;
const HALF: number = (5.25 * INCH) / 2;
const HANG: number = 16 * INCH - 0.0015;

describe("lanternPracticalLightConstruction", (): void => {
  test("stacks the fount, the globe over the burner and the cap to the lantern's 12 in top", (): void => {
    const lantern = requireArchetypeFixture(lanternPracticalLightConstruction({}));
    cylinder(lantern.parts, "fount", HALF, FOOT, { x: 0, y: FOOT / 2, z: 0 });
    cylinder(lantern.parts, "globe", ((2 + 13 / 16) * INCH) / 2, 5.5 * INCH, { x: 0, y: (FOOT + CROWN) / 2, z: 0 });
    cylinder(lantern.parts, "cap", ((2 + 3 / 8) * INCH) / 2, 12 * INCH - CROWN, { x: 0, y: (CROWN + 12 * INCH) / 2, z: 0 });
    near(lantern.affordance("light").frame.translation, { x: 0, y: FOOT, z: 0 });
    assert.ok(Math.abs(lantern.properties.mass - 2 * 0.45359237) <= 1e-12);
  });

  test("raises the bail over the base's edges with its wire's top at 16 in, hooked and hooked-gripped there", (): void => {
    const lantern = requireArchetypeFixture(lanternPracticalLightConstruction({}));
    cylinder(lantern.parts, "bailLeft", 0.0015, HANG - FOOT, { x: HALF, y: (FOOT + HANG) / 2, z: 0 });
    cylinder(lantern.parts, "bailRight", 0.0015, HANG - FOOT, { x: -HALF, y: (FOOT + HANG) / 2, z: 0 });
    cylinder(lantern.parts, "bail", 0.0015, 2 * HALF, { x: 0, y: HANG, z: 0 });
    const grip = lantern.affordance("grip");
    near(grip.frame.translation, { x: 0, y: HANG, z: 0 });
    assert.equal(grip.grip, "hook");
    assert.equal(grip.aperture, 0.003);
    assert.ok(Math.abs((grip.length ?? NaN) - 2 * HALF) <= 1e-12);
    near(lantern.affordance("hook").frame.translation, { x: 0, y: HANG, z: 0 });
  });
});

function cylinder(parts: readonly IAutoMovieModelPart[], id: string, radius: number, height: number, centre: IAutoMovieVector3): void {
  const part: IAutoMovieModelPart | undefined = parts.find((candidate): boolean => candidate.id === id);
  assert.ok(part && part.geometry.type === "primitive" && part.geometry.shape.type === "cylinder", id);
  assert.ok(Math.abs(part.geometry.shape.radius - radius) <= 1e-12, id);
  assert.ok(Math.abs(part.geometry.shape.height - height) <= 1e-12, id);
  near(part.transform?.translation, centre);
}

function near(actual: IAutoMovieVector3 | undefined, expected: IAutoMovieVector3): void {
  assert.ok(
    actual !== undefined && vclose(actual, expected, 1e-12),
    `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
  );
}
