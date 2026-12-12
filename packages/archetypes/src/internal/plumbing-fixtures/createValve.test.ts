import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import { createValve } from "./createValve";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

describe("createValve", (): void => {
  test("lays the 4 in valve's pipe on the floor and levels its 254 mm handwheel 610 mm over the axis", (): void => {
    const valve = requireArchetypeFixture(createValve({ model: "4in" }, 2));
    assert.equal(valve.name, "gate valve 4in");
    // Bore 0.1 m, so the axis is 0.05 m up and the wheel 0.66 m; the stub runs half the height each way.
    cylinder(valve.parts, "pipe", 0.05, 0.61, { x: 0, y: 0.05, z: 0 });
    cylinder(valve.parts, "bonnet", 0.07, 0.28, { x: 0, y: 0.19, z: 0 });
    cylinder(valve.parts, "stem", 0.01, 0.33, { x: 0, y: 0.495, z: 0 });
    // The rim is a square inscribed in the wheel's circle, each side a chord r√2 long.
    const radius: number = 0.127;
    const side: number = radius * Math.SQRT1_2;
    for (const [id, centre] of [
      ["rim-1", { x: 0, y: 0.66, z: side }],
      ["rim-2", { x: -side, y: 0.66, z: 0 }],
      ["rim-3", { x: 0, y: 0.66, z: -side }],
      ["rim-4", { x: side, y: 0.66, z: 0 }],
    ] satisfies [string, IAutoMovieVector3][])
      cylinder(valve.parts, id, 0.01, radius * Math.SQRT2, centre);
    const wheel = valve.affordance("wheel");
    near(wheel.frame.translation, { x: 0, y: 0.66, z: 0 });
    assert.equal(wheel.radius, radius);
    assert.equal(valve.properties.mass, valve.dimensions.mass);
  });

  test("takes the 6 in valve's bore, height and wheel together from its row", (): void => {
    const valve = requireArchetypeFixture(createValve({ model: "6in" }, 2));
    assert.deepEqual([valve.dimensions.bore, valve.dimensions.height, valve.dimensions.wheel], [0.15, 0.789, 0.305]);
    near(valve.affordance("wheel").frame.translation, { x: 0, y: 0.075 + 0.789, z: 0 });
  });

  test("refuses a mass past its 90 kg band", (): void => {
    assertArchetypeRefused(createValve({ mass: 100 }));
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
