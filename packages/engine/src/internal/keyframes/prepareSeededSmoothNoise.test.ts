import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRandom } from "@automovie/interface";

import { prepareQuietMotionNoise } from "./prepareQuietMotionNoise";
import { prepareSeededSmoothNoise } from "./prepareSeededSmoothNoise";

describe("prepareSeededSmoothNoise", () => {
  test("is zero at and outside the window ends", () => {
    const noise = prepareSeededSmoothNoise(random(() => 0.5), 3, 2);
    for (const ratio of [-0.5, 0, 1, 1.5]) assert.equal(noise(ratio), 0);
  });

  test("sums the indexed spectrum under the squared bump", () => {
    const indices: number[] = [];
    // Even indices pick the full frequency, odd indices a quarter-turn phase.
    const noise = prepareSeededSmoothNoise(
      random((index) => (indices.push(index), index % 2 === 0 ? 1 : 0.25)),
      2,
      0.5,
      2,
    );
    assert.deepEqual(indices, [0, 1, 2, 3]);
    // Each term is sin(2π · 0.5 · 2r + π/2) = cos(2πr); the bump is 1 at r = 1/2.
    close(noise(0.5), -2 / Math.SQRT2);
    // At r = 1/8 the bump 16r²(1-r)² is 49/256 and each term is cos(π/4).
    close(noise(0.125), ((49 / 256) ** 2 * 2 * Math.SQRT1_2) / Math.SQRT2);
    const lowest = prepareSeededSmoothNoise(random(() => 0), 1, 1, 1);
    // A zero draw gives 0.3 of the frequency limit and no phase.
    close(lowest(0.5), Math.sin(0.3 * Math.PI));
  });

  test("throws on a nonpositive duration, frequency or term count", () => {
    for (const [duration, frequency, terms] of [[0, 1, 1], [1, -1, 1], [1, 1, 0]] as const)
      assert.throws(() => prepareSeededSmoothNoise(random(() => 0), duration, frequency, terms));
  });
});

test("the open spectrum keeps its frequency past the first second", () => {
  const noise = prepareQuietMotionNoise(random((index) => index % 2 === 0 ? 1 : 0), 0.5, 2);
  close(noise(0.5), Math.SQRT2);
  close(noise(1.5), -Math.SQRT2);
  close(noise(2.5), Math.SQRT2);
  close(noise(0.5), Math.SQRT2);
});

function random(float: (index: number) => number): IAutoMovieRandom {
  const self: IAutoMovieRandom = {
    seed: "noise",
    block: () => [0, 0, 0, 0],
    uint32: () => 0,
    float,
    stream: () => self,
  };
  return self;
}

function close(actual: number, expected: number): void {
  assert.ok(Math.abs(actual - expected) <= 1e-12, `expected ${actual} near ${expected}`);
}
