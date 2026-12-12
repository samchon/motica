import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createRowingMachineArchetype } from "./createRowingMachineArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;
const POUND: number = 0.45359237;

function near(actual: number, expected: number, tolerance: number, label: string): void {
  assert(Math.abs(actual - expected) <= tolerance, `${label}: ${actual}, ${expected} expected`);
}

describe("createRowingMachineArchetype", (): void => {
  test("builds the Concept2 RowErg 96 in long and 2 ft wide on either legs, seat and mass per legs", (): void => {
    // Concept2 RowErg: a 14 in seat at 57 lb on standard legs, 20 in at 68 lb on tall legs.
    for (const [legs, seat, pounds] of [["standard", 14, 57], ["tall", 20, 68]] satisfies ["standard" | "tall", number, number][]) {
      const erg = requireArchetypeFixture(createRowingMachineArchetype({ legs }, 1));
      near(archetypeExtent(erg, "z", ["rail"]).size, 96 * INCH, 1e-12, `${legs} length`);
      near(archetypeExtent(erg, "x", ["rearFoot"]).size, 24 * INCH, 1e-12, `${legs} width`);
      near(archetypeExtent(erg, "y", ["seat"]).high, seat * INCH, 1e-12, `${legs} seat height`);
      near(erg.affordance("seat").frame.translation.y, seat * INCH, 1e-12, `${legs} seat site`);
      near(erg.body.mass, pounds * POUND, 1e-12, `${legs} mass`);
      assert.equal(erg.name, `rowing machine on ${legs} legs`);
    }
  });

  test("stands the rail's feet on the floor under the rail, one at each end", (): void => {
    const erg = requireArchetypeFixture(createRowingMachineArchetype({ legs: "standard" }, 2));
    for (const foot of ["rearFoot", "frontFoot"]) {
      near(archetypeExtent(erg, "y", [foot]).low, 0, 1e-12, `${foot} on the floor`);
      near(archetypeExtent(erg, "y", [foot]).high, archetypeExtent(erg, "y", ["rail"]).low, 1e-12, `${foot} under the rail`);
    }
    near(archetypeExtent(erg, "z", ["frontFoot"]).high, 48 * INCH, 1e-12, "front foot at the front");
    near(archetypeExtent(erg, "z", ["rearFoot"]).low, -48 * INCH, 1e-12, "rear foot at the rear");
  });

  test("tilts both stretcher plates back toward the seat by 40 degrees, the feet resting on them", (): void => {
    const erg = requireArchetypeFixture(createRowingMachineArchetype({ legs: "tall" }, 3));
    assert.deepEqual(erg.affordance("seat").footrests, { left: "leftFoot", right: "rightFoot" });
    for (const id of ["leftFoot", "rightFoot"] satisfies ("leftFoot" | "rightFoot")[]) {
      const normal = AutoMovieEngineQuaternion.rotateVector(erg.affordance(id).frame.rotation, AutoMovieEngineVector3.create(0, 1, 0));
      near(normal.y, Math.sin((40 * Math.PI) / 180), 1e-12, `${id} up`);
      near(normal.z, -Math.cos((40 * Math.PI) / 180), 1e-12, `${id} toward the seat`);
    }
    near(erg.affordance("leftFoot").frame.translation.x, -erg.affordance("rightFoot").frame.translation.x, 1e-12, "plates mirrored");
  });

  test("hangs the handle across the front at its drawn width", (): void => {
    const erg = requireArchetypeFixture(createRowingMachineArchetype({ legs: "standard", handleWidth: 0.5 }, 4));
    near(archetypeExtent(erg, "x", ["handle"]).size, 0.5, 1e-12, "handle width");
    const handle = erg.affordance("handle");
    assert.equal(handle.length, 0.5);
    assert.equal(handle.grip, "power");
    assert(handle.frame.translation.z > erg.affordance("seat").frame.translation.z, "the handle ahead of the seat");
  });
});
