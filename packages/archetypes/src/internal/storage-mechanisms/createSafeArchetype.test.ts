import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import { createSafeArchetype } from "./createSafeArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

// The AMSEC BFX6030's published figures, inches: 59.25 tall, 30 wide, 26 deep,
// a 51.75 by 22 5/16 in clear opening and a 4.75 in door.
const INCH: number = 0.0254;
const HEIGHT: number = 59.25 * INCH;
const WIDTH: number = 30 * INCH;
const DEPTH: number = 26 * INCH;
const CLEAR_HEIGHT: number = 51.75 * INCH;
const CLEAR_WIDTH: number = (22 + 5 / 16) * INCH;
const DOOR: number = 4.75 * INCH;

function near(actual: IAutoMovieVector3 | undefined, expected: IAutoMovieVector3): void {
  assert.ok(
    actual !== undefined && Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= 1e-12,
    `${JSON.stringify(actual)}, ${JSON.stringify(expected)} expected`,
  );
}

function box(parts: readonly IAutoMovieModelPart[], id: string, sides: IAutoMovieVector3, centre: IAutoMovieVector3): void {
  const part: IAutoMovieModelPart | undefined = parts.find((candidate) => candidate.id === id);
  assert.ok(part?.geometry.type === "primitive" && part.geometry.shape.type === "box", id);
  const { width, height, depth } = part.geometry.shape;
  near({ x: width, y: height, z: depth }, sides);
  near(part.transform?.translation, centre);
}

test("sets the body behind the door and frames the clear opening with stiles and rails", (): void => {
  const safe = requireArchetypeFixture(createSafeArchetype());
  const back: number = DEPTH - DOOR;
  const front: number = DEPTH - DOOR / 2;
  const stile: number = (WIDTH - CLEAR_WIDTH) / 2;
  const rail: number = (HEIGHT - CLEAR_HEIGHT) / 2;
  box(safe.parts, "body", { x: WIDTH, y: HEIGHT, z: back }, { x: 0, y: HEIGHT / 2, z: back / 2 });
  box(safe.parts, "stile-left", { x: stile, y: HEIGHT, z: DOOR }, { x: (WIDTH - stile) / 2, y: HEIGHT / 2, z: front });
  box(safe.parts, "stile-right", { x: stile, y: HEIGHT, z: DOOR }, { x: -(WIDTH - stile) / 2, y: HEIGHT / 2, z: front });
  box(safe.parts, "rail-top", { x: CLEAR_WIDTH, y: rail, z: DOOR }, { x: 0, y: HEIGHT - rail / 2, z: front });
  box(safe.parts, "rail-bottom", { x: CLEAR_WIDTH, y: rail, z: DOOR }, { x: 0, y: rail / 2, z: front });
  box(safe.parts, "door", { x: CLEAR_WIDTH, y: CLEAR_HEIGHT, z: DOOR }, { x: 0, y: HEIGHT / 2, z: front });
});

test("hangs the door on the requested side of the opening at the front face", (): void => {
  for (const [hinge, x] of [
    ["right", CLEAR_WIDTH / 2],
    ["left", -CLEAR_WIDTH / 2],
  ] satisfies ["left" | "right", number][]) {
    const door = requireArchetypeFixture(createSafeArchetype({ hinge })).affordance("door");
    assert.deepEqual([door.kind, door.parts], ["hinge", ["door"]], hinge);
    near(door.frame.translation, { x, y: HEIGHT / 2, z: DEPTH });
  }
});

test("weighs the safe at its published 1081 lb", (): void => {
  assert.ok(Math.abs(requireArchetypeFixture(createSafeArchetype()).body.mass - 1081 * 0.45359237) <= 1e-9);
});
