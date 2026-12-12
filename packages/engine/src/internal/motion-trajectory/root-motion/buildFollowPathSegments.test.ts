import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { buildFollowPathSegments } from "./buildFollowPathSegments";
import type { IFollowPathSegment } from "./IFollowPathSegment";

describe("buildFollowPathSegments", () => {
  test("cuts a polyline into unit-direction stretches with cumulative arc length", () => {
    const result: ReturnType<typeof buildFollowPathSegments> = buildFollowPathSegments([
      { x: 0, y: 5, z: 0 },
      { x: 3, y: 9, z: 4 },
      { x: 3, y: 0, z: -2 },
    ]);
    assert.ok(result.success);
    const segments: IFollowPathSegment[] = result.value;
    assert.equal(segments.length, 2);
    // The rise in Y is ignored: the first stretch is the 3-4-5 run on the plan.
    assert.deepEqual(segments[0], {
      x: 0,
      z: 0,
      dirX: 0.6,
      dirZ: 0.8,
      yawDeg: segments[0]!.yawDeg,
      length: 5,
      from: 0,
    });
    assert.ok(nclose(segments[0]!.yawDeg, (Math.atan(3 / 4) * 180) / Math.PI, 1e-14));
    assert.deepEqual(segments[1], { x: 3, z: 4, dirX: 0, dirZ: -1, yawDeg: segments[1]!.yawDeg, length: 6, from: 5 });
    assert.ok(nclose(segments[1]!.yawDeg, 180, 1e-14));
  });

  test("refuses fewer than two waypoints and coincident plan points", () => {
    const missing: ReturnType<typeof buildFollowPathSegments> =
      buildFollowPathSegments([{ x: 0, y: 0, z: 0 }]);
    assert.equal(missing.success, false);
    assert.match(missing.errors[0]!.reason, /at least two waypoints/);
    assert.equal(missing.value, null);
    const coincident: ReturnType<typeof buildFollowPathSegments> = buildFollowPathSegments([
      { x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 1, y: 3, z: 0 },
    ]);
    assert.equal(coincident.success, false);
    assert.match(coincident.errors[0]!.reason, /waypoints 1 and 2 coincide/);
    assert.ok(coincident.value !== null);
    assert.equal(coincident.value.length, 1);
    assert.equal(coincident.value[0]!.length, 1);
  });

  test("refuses a stretch too short to advance the arc length", () => {
    const result: ReturnType<typeof buildFollowPathSegments> = buildFollowPathSegments([
      { x: 0, y: 0, z: 0 }, { x: 1e18, y: 0, z: 0 }, { x: 1e18, y: 0, z: 1e-6 },
    ]);
    assert.equal(result.success, false);
    assert.match(result.errors[0]!.reason, /stretch 1 must advance/);
    assert.ok(result.value !== null);
    assert.equal(result.value[0]!.length, 1e18);
  });
});
