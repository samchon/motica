import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import { createPramArchetype } from "./createPramArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function near(actual: number | undefined, expected: number): void {
  assert.ok(actual !== undefined, `${expected} is stated`);
  assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} is not ${expected}`);
}

function centre(parts: readonly IAutoMovieModelPart[], id: string): IAutoMovieVector3 {
  const part: IAutoMovieModelPart | undefined = parts.find((candidate: IAutoMovieModelPart): boolean => candidate.id === id);
  assert.ok(part !== undefined && part.transform !== null, `${id} is placed`);
  return part.transform.translation;
}

describe("createPramArchetype", (): void => {
  for (const seed of [1, 5]) {
    const pram = requireArchetypeFixture(createPramArchetype({}, seed));
    const { length, width, handleHeight } = pram.dimensions;

    test(`spans the drawn length from the front wheels' axle to the push bar (seed ${seed})`, (): void => {
      const handle: IAutoMovieAffordance = pram.affordance("handle");
      assert.ok(length !== undefined, "the length is drawn");
      near(centre(pram.parts, "frontLeftWheel").z - handle.frame.translation.z, length);
      near(handle.frame.translation.y, handleHeight ?? Number.NaN);
    });

    test(`sets the wheels at the drawn width and the bar and bed 10 cm inside it (seed ${seed})`, (): void => {
      assert.ok(width !== undefined, "the width is drawn");
      near(centre(pram.parts, "frontLeftWheel").x, width / 2);
      near(centre(pram.parts, "backRightWheel").x, -width / 2);
      near(pram.affordance("handle").length, width - 0.1);
      near(pram.affordance("bassinet").width, width - 0.1);
    });
  }
});
