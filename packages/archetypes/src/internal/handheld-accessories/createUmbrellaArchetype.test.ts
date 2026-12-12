import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createUmbrellaArchetype } from "./createUmbrellaArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

describe("createUmbrellaArchetype", (): void => {
  test("takes BLUNT's model whole: the classic 840 mm long, the exec 955 mm", (): void => {
    for (const [model, length, mass] of [
      ["classic", 0.84, 0.66],
      ["exec", 0.955, 0.91],
    ] satisfies ["classic" | "exec", number, number][]) {
      const umbrella = requireArchetypeFixture(createUmbrellaArchetype({ model }, 2));
      const y = archetypeExtent(umbrella, "y");
      assert.ok(Math.abs(y.low) <= 1e-12 && Math.abs(y.high - length) <= 1e-12);
      assert.equal(umbrella.body?.mass, mass);
    }
  });

  test("closes the hand on the 120 mm handle at the drawn grip diameter", (): void => {
    const umbrella = requireArchetypeFixture(createUmbrellaArchetype({ gripDiameter: 0.035 }));
    const grip = umbrella.affordance("grip");
    assert.equal(grip.aperture, 0.035);
    assert.equal(grip.length, 0.12);
    assert.ok(Math.abs(grip.frame.translation.y - 0.06) <= 1e-12);
    assert.ok(Math.abs(archetypeExtent(umbrella, "x", ["handle"]).size - 0.035) <= 1e-12);
    assertArchetypeRefused(createUmbrellaArchetype({ gripDiameter: 0.05 }), { axis: "gripDiameter" });
  });

  test("furls the ribs on a runner when closed, and opens the canopy's full diameter under the shaft's top when open", (): void => {
    const closed = requireArchetypeFixture(createUmbrellaArchetype({ model: "classic" }));
    assert.equal(closed.name, "umbrella");
    assert.equal(closed.affordance("runner").kind, "slider");
    assert.throws((): unknown => closed.affordance("canopy"));
    const open = requireArchetypeFixture(createUmbrellaArchetype({ model: "classic", open: true }));
    assert.equal(open.name, "open umbrella");
    assert.throws((): unknown => open.affordance("runner"));
    const canopy = open.affordance("canopy");
    assert.equal(canopy.width, 1.2);
    assert.ok(Math.abs(canopy.frame.translation.y - 0.84) <= 1e-12);
    assert.ok(Math.abs(archetypeExtent(open, "x", ["canopy"]).size - 1.2) <= 1e-12);
  });
});
