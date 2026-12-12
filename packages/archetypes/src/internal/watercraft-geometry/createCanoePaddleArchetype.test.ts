import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance } from "@automovie/interface";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { createCanoePaddleArchetype } from "./createCanoePaddleArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;

function near(actual: number | undefined, expected: number): void {
  assert.ok(actual !== undefined, `${expected} is stated`);
  assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} is not ${expected}`);
}

describe("createCanoePaddleArchetype", (): void => {
  const paddle = requireArchetypeFixture(createCanoePaddleArchetype());
  const half: number = 28 * INCH;

  test("ends the 56 in paddle in its blade tip, facing away from the shaft", (): void => {
    const tip: IAutoMovieAffordance = paddle.affordance("bladeTip");
    near(tip.frame.translation.x, -half);
    near(AutoMovieArchetypeFrame.axis(tip.frame, "y").x, -1);
    near(tip.width, 0.66 * 8.2 * INCH);
  });

  test("takes the lower hand 0.24 m above the 19 in blade's shoulder", (): void => {
    near(paddle.affordance("shaftGrip").frame.translation.x, -half + 19 * INCH + 0.24);
  });

  test("crosses the T-grip at the top, its thumb side across the shaft", (): void => {
    const top: IAutoMovieAffordance = paddle.affordance("topGrip");
    near(top.frame.translation.x, half - 0.017);
    near(AutoMovieArchetypeFrame.axis(top.frame, "x").z, 1);
    near(AutoMovieArchetypeFrame.axis(top.frame, "y").x, 1);
    near(top.length, 0.11);
  });
});
