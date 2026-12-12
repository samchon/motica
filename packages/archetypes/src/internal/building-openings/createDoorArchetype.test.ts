import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieArchetypeDoor } from "../../architecture/AutoMovieArchetypeDoor";
import { createDoorArchetype } from "./createDoorArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;

test("gives a hinged leaf's clear opening as its width less its thickness, off-centre by half of it", (): void => {
  // A 3 ft 0 in by 6 ft 8 in leaf, 1-3/4 in thick: opened square, the leaf
  // stands in the opening on its hinge side, leaving 34-1/4 in clear from the floor.
  for (const [hinge, sign] of [
    ["right", -1],
    ["left", 1],
  ] satisfies ["left" | "right", number][]) {
    const aperture = requireArchetypeFixture(createDoorArchetype({
      kind: "hinged",
      hinge,
      nominalWidth: "3ft0in",
      nominalHeight: "6ft8in",
      nominalThickness: "1-3/4in",
    })).affordance("aperture");
    assert.equal(aperture.kind, "aperture");
    assert.ok(Math.abs((aperture.width ?? NaN) - (36 - 1.75) * INCH) <= 1e-12, hinge);
    assert.ok(Math.abs((aperture.height ?? NaN) - 80 * INCH) <= 1e-12, hinge);
    assert.ok(Math.abs(aperture.frame.translation.x - (sign * 1.75 * INCH) / 2) <= 1e-12, hinge);
    assert.equal(aperture.frame.translation.y, 0);
    assert.equal(aperture.frame.translation.z, 0);
  }
});

test("moves a sliding leaf on a slider and a hinged leaf on a hinge", (): void => {
  const sliding = requireArchetypeFixture(createDoorArchetype({ kind: "sliding", latchBackset: "2-3/4in" }, 31));
  assert.equal(sliding.affordance("slide").kind, "slider");
  const resistance = AutoMovieArchetypeDoor.hingeResistance(sliding);
  assert(!resistance.success);
  assert.equal(resistance.value, null);
  assert.deepEqual(resistance.errors.map(({ kind, path }) => ({ kind, path })), [
    { kind: "affordance", path: "$input.door.hinge" },
  ]);
  const hinged = requireArchetypeFixture(createDoorArchetype({ kind: "hinged", hardware: "knob" }, 31));
  assert.equal(hinged.affordance("hinge").kind, "hinge");
  assert.ok((hinged.affordance("hinge").travel ?? 0) > 0);
});

/**
 * The hinge carries the leaf and hardware at their allocated masses.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Identifies which masses move with the hinge.
 * @evidence contracts/development/testing.md#behavioral-verification Reads a door's resistance at two masses with the same geometry and opening force.
 * @evidence contracts/development/testing.md#independent-expectations A uniform leaf's edge-axis inertia bounds the carried assembly from below. The inertia with the stationary frame added bounds it from above.
 */
test("reads inertia without the frame and keeps opening resistance independent of mass", (): void => {
  const light = requireArchetypeFixture(AutoMovieArchetypeDoor.create({ mass: 25 }));
  const heavy = requireArchetypeFixture(AutoMovieArchetypeDoor.create({ mass: 45 }));
  const a = requireArchetypeFixture(AutoMovieArchetypeDoor.hingeResistance(light));
  const b = requireArchetypeFixture(AutoMovieArchetypeDoor.hingeResistance(heavy));
  const { width, thickness } = heavy.dimensions;
  const leafOnly = heavy.masses["leaf"]! * (width! ** 2 + thickness! ** 2) / 3;
  const withFrame: number = requireArchetypeFixture(heavy.moment(heavy.affordance("hinge").frame.translation, { x: 0, y: 1, z: 0 }));
  assert(b.inertia > leafOnly && b.inertia < withFrame);
  assert(Math.abs(b.inertia / a.inertia - 45 / 25) < 1e-12);
  assert(b.frictionTorque > 0);
  assert.equal(b.frictionTorque, a.frictionTorque);
});
