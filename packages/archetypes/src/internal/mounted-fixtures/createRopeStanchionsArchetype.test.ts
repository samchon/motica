import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import { ROPE_STANCHIONS_BASE_THICKNESS } from "../street-fixtures/ROPE_STANCHIONS_BASE_THICKNESS";
import { createRopeStanchionsArchetype } from "./createRopeStanchionsArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;
const LENGTH: number = 72 * INCH;
const HEIGHT: number = 40 * INCH;
const POST: number = 2.75 * INCH;
const BASE: number = 14.5 * INCH;
const ROPE: number = 1.5 * INCH;

describe("createRopeStanchionsArchetype", (): void => {
  test("stands Lavi's 40 in posts 6 ft apart on their 14.5 in bases and grips each shaft at mid height", (): void => {
    const stanchions = requireArchetypeFixture(createRopeStanchionsArchetype({}, 3));
    for (const [id, x] of [
      ["leftPost", LENGTH / 2],
      ["rightPost", -LENGTH / 2],
    ] satisfies ["leftPost" | "rightPost", number][]) {
      cylinder(stanchions.parts, `${id}-base`, BASE / 2, ROPE_STANCHIONS_BASE_THICKNESS, {
        x,
        y: ROPE_STANCHIONS_BASE_THICKNESS / 2,
        z: BASE / 2,
      });
      cylinder(stanchions.parts, `${id}-post`, POST / 2, HEIGHT - ROPE_STANCHIONS_BASE_THICKNESS, {
        x,
        y: (HEIGHT + ROPE_STANCHIONS_BASE_THICKNESS) / 2,
        z: BASE / 2,
      });
      const grip = stanchions.affordance(id);
      near(grip.frame.translation, { x, y: HEIGHT / 2, z: BASE / 2 });
      assert.ok(Math.abs((grip.aperture ?? NaN) - POST) <= 1e-12);
      assert.ok(Math.abs((grip.length ?? NaN) - HEIGHT) <= 1e-12);
    }
  });

  test("hangs the 1.5 in rope with its top at the post tops, between the shafts' inner faces", (): void => {
    const stanchions = requireArchetypeFixture(createRopeStanchionsArchetype({}, 3));
    const hang: number = HEIGHT - ROPE / 2;
    cylinder(stanchions.parts, "rope", ROPE / 2, LENGTH - POST, { x: 0, y: hang, z: BASE / 2 });
    const rope = stanchions.affordance("rope");
    near(rope.frame.translation, { x: 0, y: hang, z: BASE / 2 });
    assert.ok(Math.abs((rope.length ?? NaN) - (LENGTH - POST)) <= 1e-12);
    assert.ok(Math.abs((rope.aperture ?? NaN) - ROPE) <= 1e-12);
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
