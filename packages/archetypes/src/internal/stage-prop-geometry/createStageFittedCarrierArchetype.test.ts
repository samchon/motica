import assert from "node:assert/strict";
import { test } from "vitest";
import { createStageFittedCarrierArchetype } from "./createStageFittedCarrierArchetype";
import { createStagePracticeSwordPropArchetype } from "./createStagePracticeSwordPropArchetype";
import { createStageTwoHandedSwordPropArchetype } from "./createStageTwoHandedSwordPropArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const GAP: number = 0.006;
const WALL: number = 0.012;

test("sinks the blade to its crossguard: the mouth a wall above the blade's length past the guard", (): void => {
  const length: number = 1.16;
  const carrier = requireArchetypeFixture(createStageFittedCarrierArchetype({ display: requireArchetypeFixture(createStageTwoHandedSwordPropArchetype({ id: "display", length })) }));
  const mouth: number = WALL + length - 0.264 * length;
  assert.ok(Math.abs((carrier.dimensions.length ?? Number.NaN) - mouth) <= 1e-15);
  assert.ok(Math.abs((carrier.dimensions.opening ?? Number.NaN) - 2 * (0.029 * length + GAP)) <= 1e-15);
  assert.ok(Math.abs(carrier.affordance("mouth").frame.translation.y - mouth) <= 1e-15);
  assert.ok(Math.abs(carrier.affordance("seated").frame.translation.y - (mouth + 0.264 * length + GAP)) <= 1e-15);
  assert.ok(Math.abs(carrier.affordance("opening").frame.translation.y - (mouth + length + GAP)) <= 1e-15);
  assert.equal(carrier.properties.mass, 0.25);
});

test("leaves the opening clear between the walls' inner faces", (): void => {
  const carrier = requireArchetypeFixture(createStageFittedCarrierArchetype({ display: requireArchetypeFixture(createStageTwoHandedSwordPropArchetype({ id: "display" })) }));
  const opening: number = carrier.dimensions.opening ?? Number.NaN;
  for (const [id, axis] of [["left-wall", "x"], ["right-wall", "x"], ["front-wall", "z"], ["rear-wall", "z"]] satisfies [string, "x" | "z"][]) {
    const wall = carrier.parts.find((part): boolean => part.id === id);
    if (wall?.geometry.type !== "primitive" || wall.geometry.shape.type !== "box" || wall.transform === null) assert.fail(id);
    const thickness: number = axis === "x" ? wall.geometry.shape.width : wall.geometry.shape.depth;
    assert.ok(Math.abs(Math.abs(wall.transform.translation[axis]) - thickness / 2 - opening / 2) <= 1e-15, id);
  }
});

test("refuses a display that is not the padded longsword, or one sharing the carrier's id", (): void => {
  const display = requireArchetypeFixture(createStagePracticeSwordPropArchetype({ id: "same" }));
  const invalid = createStageFittedCarrierArchetype({ display, id: "same" });
  assertArchetypeRefused(invalid, { axis: "display" });
  assertArchetypeRefused(invalid, { axis: "id" });
});
