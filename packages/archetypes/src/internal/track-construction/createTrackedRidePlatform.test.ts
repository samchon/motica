import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMovieTransform, IAutoMovieVector3 } from "@automovie/interface";

import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { createTrackedRidePlatform } from "./createTrackedRidePlatform";

const ROUNDING: number = 1e-12;
const IDENTITY: IAutoMovieTransform = { translation: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } };

/** A boarding strip 0.6 m wide and 1 m deep on the car's right side, 0.5 m up. */
const BOARDING: IAutoMovieAffordance = {
  id: "boarding",
  kind: "surface",
  frame: { ...IDENTITY, translation: { x: 0.8, y: 0.5, z: 0 } },
  extent: null,
  width: 0.6,
  depth: 1,
};

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= ROUNDING, JSON.stringify(actual));
}

test("lays a 1.5 m platform outward from the strip's edge, at least 3 m deep, at the strip's height", (): void => {
  const surface = requireArchetypeFixture(createTrackedRidePlatform("ride/stops/start", IDENTITY, BOARDING.frame, BOARDING, 0.6));
  assert.equal(surface.kind, "platform");
  assert.deepEqual(surface.height, { kind: "constant", value: 0.5 });
  const expected: IAutoMovieVector3[] = [
    { x: 1.1, y: 0, z: -1.5 },
    { x: 2.6, y: 0, z: -1.5 },
    { x: 2.6, y: 0, z: 1.5 },
    { x: 1.1, y: 0, z: 1.5 },
  ];
  assert.equal(surface.polygon.length, 4);
  surface.polygon.forEach((point, index): void => near(point, expected[index] ?? { x: NaN, y: NaN, z: NaN }));
});

test("lays the platform on the left for a strip on the car's left side", (): void => {
  const left: IAutoMovieAffordance = { ...BOARDING, frame: { ...IDENTITY, translation: { x: -0.8, y: 0.5, z: 0 } } };
  const surface = requireArchetypeFixture(createTrackedRidePlatform("ride/stops/start", IDENTITY, left.frame, left, 0.6));
  near(surface.polygon[0] ?? { x: NaN, y: NaN, z: NaN }, { x: -1.1, y: 0, z: -1.5 });
  near(surface.polygon[1] ?? { x: NaN, y: NaN, z: NaN }, { x: -2.6, y: 0, z: -1.5 });
});

test("refuses a threshold that is tilted, upside down or turned off the car's side", (): void => {
  const at = BOARDING.frame.translation;
  for (const rotation of [
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(10),
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(180),
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(90),
  ]) {
    const result = createTrackedRidePlatform("ride/stops/start", IDENTITY, { ...IDENTITY, translation: at, rotation }, BOARDING, 0.6);
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.match(result.errors[0]!.reason, /boarding surface must be level, upward and side-aligned/);
    assert.deepEqual(result.errors[0]?.location?.point, at);
  }
});
