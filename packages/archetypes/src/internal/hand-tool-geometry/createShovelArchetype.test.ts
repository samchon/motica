import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { LONG_IMPLEMENT_DRAW_BLADE_WIDTH } from "./LONG_IMPLEMENT_DRAW_BLADE_WIDTH";
import { LONG_IMPLEMENT_DRAW_D_GRIP } from "./LONG_IMPLEMENT_DRAW_D_GRIP";
import { createShovelArchetype } from "./createShovelArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(
    Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= 1e-12,
    `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`,
  );
}

function close(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual} is not ${expected}`);
}

function figure(dimensions: Readonly<Partial<Record<string, number>>>, name: string): number {
  const value: number | undefined = dimensions[name];
  assert(value !== undefined, name);
  return value;
}

test("stands the blade on the ground and tops the drawn length with the D grip", (): void => {
  for (const seed of [0, 1, 2]) {
    const shovel = requireArchetypeFixture(createShovelArchetype({}, seed));
    const length: number = figure(shovel.dimensions, "length");
    const blade = archetypeExtent(shovel, "y", ["head"]);
    close(blade.low, 0, `ground ${seed}`);
    close(blade.high, 0.29, `blade ${seed}`);
    close(archetypeExtent(shovel, "x", ["head"]).size, LONG_IMPLEMENT_DRAW_BLADE_WIDTH, `blade width ${seed}`);
    close(archetypeExtent(shovel, "y").high, length, `length ${seed}`);
    close(archetypeExtent(shovel, "x", ["grip"]).size, LONG_IMPLEMENT_DRAW_D_GRIP, `grip ${seed}`);
    close(shovel.body.mass, figure(shovel.dimensions, "mass"), `mass ${seed}`);
  }
});

test("joins the shaft's end to the grip bar's underside with the yoke", (): void => {
  for (const seed of [0, 1, 2]) {
    const shovel = requireArchetypeFixture(createShovelArchetype({}, seed));
    const length: number = figure(shovel.dimensions, "length");
    const shaft = archetypeExtent(shovel, "y", ["shaft"]);
    const yoke = archetypeExtent(shovel, "y", ["yoke"]);
    const grip = archetypeExtent(shovel, "y", ["grip"]);
    close(shaft.high, length - 0.1, `shaft ${seed}`);
    close(yoke.low, shaft.high, `yoke foot ${seed}`);
    close(yoke.high, grip.low, `yoke top ${seed}`);
  }
});

test("holds the D grip from above across its bar", (): void => {
  const shovel = requireArchetypeFixture(createShovelArchetype({}, 1));
  const length: number = figure(shovel.dimensions, "length");
  const diameter: number = figure(shovel.dimensions, "shaftDiameter");
  const grip: IAutoMovieAffordance = shovel.affordance("grip");
  near(grip.frame.translation, { x: 0, y: length - diameter / 2, z: 0 });
  assert.equal(grip.length, LONG_IMPLEMENT_DRAW_D_GRIP);
  close(grip.aperture ?? NaN, diameter, "aperture");
});
