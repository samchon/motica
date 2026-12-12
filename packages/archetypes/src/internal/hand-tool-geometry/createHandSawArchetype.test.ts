import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { HAND_TOOL_DRAW_BLADE_DEPTH } from "./HAND_TOOL_DRAW_BLADE_DEPTH";
import { HAND_TOOL_DRAW_GRIP } from "./HAND_TOOL_DRAW_GRIP";
import { createHandSawArchetype } from "./createHandSawArchetype";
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

test("runs the blade from the heel to the drawn length at the read tooth depth", (): void => {
  for (const seed of [0, 1, 2]) {
    const saw = requireArchetypeFixture(createHandSawArchetype({}, seed));
    const length: number = figure(saw.dimensions, "length");
    const blade = archetypeExtent(saw, "y", ["blade"]);
    close(blade.high, length, `tip ${seed}`);
    close(blade.size, figure(saw.dimensions, "blade"), `blade ${seed}`);
    close(archetypeExtent(saw, "z", ["blade"]).size, HAND_TOOL_DRAW_BLADE_DEPTH, `depth ${seed}`);
    close(saw.body.mass, figure(saw.dimensions, "mass"), `mass ${seed}`);
  }
});

test("sets the grip across the heel, square to the line to the tooth line's middle", (): void => {
  for (const seed of [0, 1, 2]) {
    const saw = requireArchetypeFixture(createHandSawArchetype({}, seed));
    const length: number = figure(saw.dimensions, "length");
    const blade: number = figure(saw.dimensions, "blade");
    const heel: number = length - blade;
    const grip: IAutoMovieAffordance = saw.affordance("grip");
    near(grip.frame.translation, { x: 0, y: heel / 2, z: 0 });
    const along: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(grip.frame.rotation, { x: 1, y: 0, z: 0 });
    const toTeeth: IAutoMovieVector3 = { x: 0, y: heel / 2 + blade / 2, z: HAND_TOOL_DRAW_BLADE_DEPTH / 2 };
    close(AutoMovieEngineVector3.dot(along, toTeeth), 0, `square ${seed}`);
    near(AutoMovieEngineQuaternion.rotateVector(grip.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 1, y: 0, z: 0 });
    assert.equal(grip.length, HAND_TOOL_DRAW_GRIP);
    close(grip.aperture ?? NaN, figure(saw.dimensions, "gripDiameter"), `aperture ${seed}`);
  }
});

test("closes the heel cheeks from the grip's ends to the blade root", (): void => {
  const saw = requireArchetypeFixture(createHandSawArchetype({}, 1));
  const heel: number = figure(saw.dimensions, "length") - figure(saw.dimensions, "blade");
  const front = archetypeExtent(saw, "z", ["heelFront"]);
  const back = archetypeExtent(saw, "z", ["heelBack"]);
  assert.ok(front.high > HAND_TOOL_DRAW_BLADE_DEPTH / 3 - 1e-12, `${front.high}`);
  assert.ok(back.low < -HAND_TOOL_DRAW_BLADE_DEPTH / 3 + 1e-12, `${back.low}`);
  for (const part of ["heelFront", "heelBack"]) assert.ok(archetypeExtent(saw, "y", [part]).high >= heel, part);
});

test("cuts with the tooth line along +Z over the blade's length", (): void => {
  const saw = requireArchetypeFixture(createHandSawArchetype({}, 1));
  const length: number = figure(saw.dimensions, "length");
  const blade: number = figure(saw.dimensions, "blade");
  const face: IAutoMovieAffordance = saw.affordance("face");
  near(face.frame.translation, { x: 0, y: length - blade / 2, z: HAND_TOOL_DRAW_BLADE_DEPTH / 2 });
  near(AutoMovieEngineQuaternion.rotateVector(face.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: 0, z: 1 });
  assert.equal(face.length, blade);
});
