import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineGeometry } from "@automovie/engine";

import { buildTennisRacketHead } from "./buildTennisRacketHead";

describe("Tennis racket head mesh", (): void => {
  test("emits both rim edges and both throat shoulders around open space", (): void => {
    const result = buildTennisRacketHead(0.3, 0.4, 0.04, -0.34, 0.03);
    assert.ok(result.success);
    const head = result.value;
    const rim = AutoMovieEngineGeometry.createMeshRayCaster(head.rim);
    // At Y = -0.26 m each shoulder spans roughly 32 to 58 mm from the centre.
    for (const z of [-1, 1])
      for (const [x, y, blocked] of [
        [0, 0, false], [0.146, 0, true], [0.16, 0, false],
        [0, -0.26, false], [-0.045, -0.26, true], [0.045, -0.26, true],
      ] satisfies [number, number, boolean][])
        assert.equal(rim.blocked([x, y, z], [0, 0, -z], 2), blocked, `Ray at ${x}, ${y}, ${z}`);
  });

  test("leaves the space between strings open and puts the centre string on the front face", (): void => {
    const result = buildTennisRacketHead(0.3, 0.4, 0.04, -0.34, 0.03);
    assert.ok(result.success);
    const head = result.value;
    const strings = AutoMovieEngineGeometry.createMeshRayCaster(head.strings);
    for (const z of [-1, 1])
      assert.equal(strings.blocked([0, 0.00945, z], [0, 0, -z], 2), false);
    const first: number | null = strings.nearest([0, 0, 1], [0, 0, -1], 2);
    assert.ok(first !== null);
    assert.ok(Math.abs(first - 0.98) <= 1e-9);
  });
});
