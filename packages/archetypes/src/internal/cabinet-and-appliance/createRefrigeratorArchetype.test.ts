import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createRefrigeratorArchetype } from "./createRefrigeratorArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

// A millimetre, the tolerance of #3368 for a part following its articulation.
const MM: number = 1e-3;

test("swings the fridge door the maker's 90 degrees out by its width from the +X hinge, its handle with it", (): void => {
  const fridge = requireArchetypeFixture(createRefrigeratorArchetype({}, 6));
  const width: number = fridge.dimensions.width ?? NaN;
  const face: number = fridge.affordance("fridgeDoor").frame.translation.z;
  assert.equal(fridge.affordance("fridgeDoor").travel, 90);
  const opened = requireArchetypeFixture(fridge.articulate({ fridgeDoor: 90 }));
  near(archetypeExtent(opened, "z", ["fridgeDoor-leaf"]).high, face + width);
  near(archetypeExtent(opened, "x", ["fridgeDoor-leaf"]).high, width / 2);
  assert.ok(opened.affordance("fridgeHandle").frame.translation.z > face + 0.5 * width);
  // The freezer door stays shut.
  near(archetypeExtent(opened, "z", ["freezerDoor-leaf"]).high, face);
});

function near(got: number, wanted: number): void {
  assert.ok(nclose(got, wanted, MM), `${got}, ${wanted} expected`);
}
