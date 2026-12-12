import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import { createPayStationArchetype } from "./createPayStationArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createPayStationArchetype", (): void => {
  test("raises the StradaPAL's 475 by 226 by 379 mm head on a 90 mm spacer over its 1488 mm body", (): void => {
    const station = requireArchetypeFixture(createPayStationArchetype({}, 5));
    box(station.parts, "cabinet", [0.29, 1.488, 0.328], { x: 0, y: 0.744, z: 0 });
    box(station.parts, "spacer", [0.29, 0.09, 0.328], { x: 0, y: 1.533, z: 0 });
    box(station.parts, "head", [0.475, 0.226, 0.379], { x: 0, y: 1.691, z: 0 });
    assert.equal(station.name, "pay station");
  });

  test("faces the body's front and side, not the head's", (): void => {
    const station = requireArchetypeFixture(createPayStationArchetype({}, 5));
    const front = station.affordance("front");
    near(front.frame.translation, { x: 0, y: 0.744, z: 0.164 });
    assert.deepEqual([front.width, front.depth], [0.29, 1.488]);
    near(station.affordance("side").frame.translation, { x: 0.145, y: 0.744, z: 0 });
  });
});

function box(parts: readonly IAutoMovieModelPart[], id: string, sides: readonly [number, number, number], centre: IAutoMovieVector3): void {
  const part: IAutoMovieModelPart | undefined = parts.find((candidate): boolean => candidate.id === id);
  assert.ok(part && part.geometry.type === "primitive" && part.geometry.shape.type === "box", id);
  const { width, height, depth } = part.geometry.shape;
  [width, height, depth].forEach((got: number, axis: number): void =>
    assert.ok(Math.abs(got - (sides[axis] ?? NaN)) <= 1e-12, `${id}: ${got}, ${sides[axis]} expected`),
  );
  near(part.transform?.translation, centre);
}

function near(actual: IAutoMovieVector3 | undefined, expected: IAutoMovieVector3): void {
  assert.ok(
    actual !== undefined && vclose(actual, expected, 1e-12),
    `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
  );
}
