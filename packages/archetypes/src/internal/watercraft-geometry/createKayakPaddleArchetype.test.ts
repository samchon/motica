import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance } from "@automovie/interface";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { createKayakPaddleArchetype } from "./createKayakPaddleArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function near(actual: number | undefined, expected: number): void {
  assert.ok(actual !== undefined, `${expected} is stated`);
  assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} is not ${expected}`);
}

describe("createKayakPaddleArchetype", (): void => {
  test("ends the 2.4 m paddle in a blade tip at each end, facing away from the shaft", (): void => {
    const paddle = requireArchetypeFixture(createKayakPaddleArchetype({ length: 2.4 }, 1));
    for (const [side, sign] of [["left", 1], ["right", -1]] satisfies ["left" | "right", number][]) {
      const tip: IAutoMovieAffordance = paddle.affordance(`${side}Tip`);
      near(tip.frame.translation.x, sign * 1.2);
      near(AutoMovieArchetypeFrame.axis(tip.frame, "y").x, sign);
    }
  });

  test("holds the hands 0.27 m either side of the middle, each grip's thumb toward the middle", (): void => {
    const paddle = requireArchetypeFixture(createKayakPaddleArchetype({ length: 2.4 }, 1));
    for (const [side, sign] of [["left", 1], ["right", -1]] satisfies ["left" | "right", number][]) {
      const grip: IAutoMovieAffordance = paddle.affordance(`${side}Grip`);
      near(grip.frame.translation.x, sign * 0.27);
      near(AutoMovieArchetypeFrame.axis(grip.frame, "x").x, -sign);
    }
  });

  test("draws the length inside 2.2 to 2.6 m when the seed picks it", (): void => {
    for (const seed of [1, 2, 3]) {
      const length: number | undefined = requireArchetypeFixture(createKayakPaddleArchetype({}, seed)).dimensions.length;
      assert.ok(length !== undefined && length >= 2.2 && length <= 2.6, `${length} is a kayak paddle's length`);
    }
  });
});
