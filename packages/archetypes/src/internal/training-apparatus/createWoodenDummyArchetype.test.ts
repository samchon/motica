import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";

import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createWoodenDummyArchetype } from "./createWoodenDummyArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;
const PARAMS: Readonly<Record<"height" | "diameter" | "arm" | "shoulder", number>> = { height: 1.45, diameter: 0.22, arm: 0.3, shoulder: 1.3 };

function near(actual: number, expected: number, tolerance: number, label: string): void {
  assert(Math.abs(actual - expected) <= tolerance, `${label}: ${actual}, ${expected} expected`);
}

function axisY(dummy: Extract<ReturnType<typeof createWoodenDummyArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"], part: string): number {
  const y = archetypeExtent(dummy, "y", [part]);
  return (y.low + y.high) / 2;
}

describe("createWoodenDummyArchetype", (): void => {
  test("draws the trunk's height and diameter across the listings", (): void => {
    assert.deepEqual(
      archetypeBandSweep([
        { name: "trunk height", minimum: 55 * INCH, maximum: 60 * INCH, source: "wooden dummy listings", measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createWoodenDummyArchetype({}, s)), "y", ["trunk"]).size },
        { name: "trunk diameter", minimum: 8 * INCH, maximum: 9 * INCH, source: "wooden dummy listings", measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createWoodenDummyArchetype({}, s)), "x", ["trunk"]).size },
      ]),
      [],
    );
  });

  test("sets the middle arm 9.5 in under the upper arms at the shoulder and the leg 13 in under it", (): void => {
    const dummy = requireArchetypeFixture(createWoodenDummyArchetype(PARAMS, 1));
    for (const arm of ["armLeft", "armRight"]) near(axisY(dummy, arm), 1.3, 1e-12, `${arm} at the shoulder`);
    near(axisY(dummy, "armMiddle"), 1.3 - 9.5 * INCH, 1e-12, "middle arm");
    near(axisY(dummy, "legUpper"), 1.3 - 9.5 * INCH - 13 * INCH, 1e-12, "leg");
  });

  test("reaches every arm forward its drawn length past the trunk's face", (): void => {
    const dummy = requireArchetypeFixture(createWoodenDummyArchetype(PARAMS, 2));
    near(archetypeExtent(dummy, "z", ["armMiddle"]).high, 0.11 + 0.3, 1e-9, "armMiddle reach");
    // A splayed arm's flat end leans out by at most its 25 mm radius.
    for (const arm of ["armLeft", "armRight"]) {
      const reach: number = archetypeExtent(dummy, "z", [arm]).high;
      assert(reach >= 0.11 + 0.3 && reach <= 0.11 + 0.3 + 0.025, `${arm} reach: ${reach}`);
    }
    near(archetypeExtent(dummy, "x", ["armLeft"]).low, -archetypeExtent(dummy, "x", ["armRight"]).high, 1e-12, "upper arms mirrored");
  });

  test("bends the leg down to the floor 25 in past the trunk and keeps the trunk above the leg", (): void => {
    const dummy = requireArchetypeFixture(createWoodenDummyArchetype(PARAMS, 3));
    // The drawn flat-ended cylinder, not its capsule collider: its lower cap's rim reaches r sqrt(1 - u_y^2) below the cap's centre.
    const leg = dummy.parts.find((part): boolean => part.id === "legLower");
    if (leg?.geometry.type !== "primitive" || leg.geometry.shape.type !== "cylinder" || leg.transform === null) assert.fail("legLower");
    const axis = AutoMovieEngineQuaternion.rotateVector(leg.transform.rotation, { x: 0, y: 1, z: 0 });
    const rim: number =
      leg.transform.translation.y -
      (leg.geometry.shape.height / 2) * Math.abs(axis.y) -
      leg.geometry.shape.radius * Math.sqrt(1 - axis.y * axis.y);
    near(rim, 0, 1e-9, "foot's rim on the floor");
    const reach: number = archetypeExtent(dummy, "z", ["legLower"]).high;
    assert(Math.abs(reach - (0.11 + 25 * INCH)) <= 1.4 * 0.025, `leg reach within its radius of 25 in: ${reach}`);
    assert(archetypeExtent(dummy, "y", ["trunk"]).high >= 1.3 + 0.15 - 1e-12, "the trunk rises past the upper arms");
    near(archetypeExtent(dummy, "y", ["trunk"]).size, 1.45, 1e-12, "trunk height");
  });

  test("strikes the trunk on its front between the upper and middle arms", (): void => {
    const dummy = requireArchetypeFixture(createWoodenDummyArchetype(PARAMS, 4));
    const trunk = dummy.affordance("trunk");
    near(trunk.frame.translation.z, 0.11, 1e-12, "on the face");
    near(trunk.frame.translation.y, 1.3 - (9.5 * INCH) / 2, 1e-12, "between the arms");
    assert.equal(trunk.width, 0.22);
  });
});
