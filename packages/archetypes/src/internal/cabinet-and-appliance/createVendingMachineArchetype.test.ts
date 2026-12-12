import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { createVendingMachineArchetype } from "./createVendingMachineArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createVendingMachineArchetype", (): void => {
  test("faces a Crane Merchant 4 at its 895 mm width and 1830 mm height", (): void => {
    const machine = requireArchetypeFixture(createVendingMachineArchetype({ model: "Merchant 4" }, 2));
    assert.equal(machine.name, "vending machine Merchant 4");
    const front = machine.affordance("front");
    assert.deepEqual([front.width, front.depth], [0.895, 1.83]);
    assert.ok(Math.abs(front.frame.translation.z - 0.813 / 2) <= 1e-12);
    assert.deepEqual([machine.affordance("side").width, machine.affordance("side").depth], [0.813, 1.83]);
    assert.ok(machine.properties.mass >= 250 && machine.properties.mass <= 350);
  });
});
