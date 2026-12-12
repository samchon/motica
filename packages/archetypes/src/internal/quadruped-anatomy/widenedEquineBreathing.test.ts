import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModelPart, IAutoMoviePrimitiveShape, IAutoMovieTransform } from "@automovie/interface";

import { widenedEquineBreathing } from "./widenedEquineBreathing";

const AT: IAutoMovieTransform = {
  translation: { x: 0.1, y: 1.5, z: 0.9 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  scale: { x: 1, y: 2, z: 1 },
};

function part(shape: IAutoMoviePrimitiveShape): IAutoMovieModelPart {
  return {
    id: "leftNostril",
    name: null,
    geometry: { type: "primitive", shape },
    material: null,
    attachedBone: null,
    transform: AT,
  };
}

describe("widenedEquineBreathing", (): void => {
  test("scales a sphere on every axis and keeps its rest geometry", (): void => {
    const source = part({ type: "sphere", radius: 2 });
    const widened = widenedEquineBreathing(source, 0.25);
    assert.equal(widened.geometry, source.geometry);
    assert.deepEqual(widened.transform, { ...AT, scale: { x: 1.25, y: 2.5, z: 1.25 } });
  });

  test("scales a capsule or a cylinder across its axis only", (): void => {
    for (const shape of [
      { type: "capsule", radius: 0.5, height: 0.05 },
      { type: "cylinder", radius: 4, height: 1 },
    ] satisfies IAutoMoviePrimitiveShape[]) {
      const source = part(shape);
      const widened = widenedEquineBreathing(source, -0.5);
      assert.equal(widened.geometry, source.geometry);
      assert.deepEqual(widened.transform, { ...AT, scale: { x: 0.5, y: 2, z: 0.5 } });
    }
  });

  test("returns the same part for no flare or a shape without a radius", (): void => {
    const round = part({ type: "sphere", radius: 1 });
    assert.equal(widenedEquineBreathing(round, 0), round);
    const box = part({ type: "box", width: 1, height: 1, depth: 1 });
    assert.equal(widenedEquineBreathing(box, 0.6), box);
  });
});
