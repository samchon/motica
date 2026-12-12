import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createWashingMachineArchetype } from "./createWashingMachineArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

// A millimetre, the tolerance of #3368 for a part following its articulation.
const MM: number = 1e-3;

test("opens the door the maker's 160 degrees, square to the front by its own width from its -X hinge", (): void => {
  const washer = requireArchetypeFixture(createWashingMachineArchetype({}, 6));
  assert.equal(washer.affordance("door").travel, 160);
  const at = washer.affordance("door").frame.translation;
  const shut = archetypeExtent(washer, "x", ["door-ring"]);
  near(shut.low, at.x);
  near(archetypeExtent(requireArchetypeFixture(washer.articulate({ door: 90 })), "z", ["door-ring"]).high, at.z + shut.size);
});

function near(got: number, wanted: number): void {
  assert.ok(nclose(got, wanted, MM), `${got}, ${wanted} expected`);
}
