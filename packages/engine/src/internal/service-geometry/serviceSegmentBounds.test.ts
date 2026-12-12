import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieServiceSegment } from "@automovie/interface";


import { serviceSegmentBounds } from "./serviceSegmentBounds";

void test("encloses the whole route padded by the radius", (): void => {
  const segment = {
    id: "s",
    radius: 0.5,
    route: [
      { x: 0, y: 2, z: 1 },
      { x: 4, y: -1, z: 1 },
      { x: 3, y: 0, z: 6 },
    ],
  } as IAutoMovieServiceSegment;
  assert.deepEqual(serviceSegmentBounds(segment), {
    success: true,
    value: {
      min: { x: -0.5, y: -1.5, z: 0.5 },
      max: { x: 4.5, y: 2.5, z: 6.5 },
    },
  });
});

void test("refuses a route without points", (): void => {
  const result = serviceSegmentBounds({
    id: "s",
    radius: 1,
    route: [],
  } as unknown as IAutoMovieServiceSegment);
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.deepEqual(
    result.errors.map(({ path, reason }) => [path, reason]),
    [["$service.segment.route", 'service segment "s" has no route to take a bound from']],
  );
});
