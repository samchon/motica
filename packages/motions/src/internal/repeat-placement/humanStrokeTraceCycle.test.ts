import { requireMotionValue } from "../test/motions/requireMotionValue";
import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { humanStrokeTraceCycle } from "./humanStrokeTraceCycle";

describe("humanStrokeTraceCycle", () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 };
  const stroke = {
    type: "trace" as const,
    effector: { type: "hand" as const, side: "right" as const, surface: "palm" as const },
    frame: {
      type: "world" as const,
      transform: { position: { x: 0, y: 1, z: 0.4 }, rotation: identity },
    },
    path: {
      type: "polyline" as const,
      points: [
        { x: 0, y: 0, z: 0 },
        { x: 0.2, y: 0, z: 0 },
      ],
    },
  };

  test("paces slow traces by closed path length / speed and clamps fast traces at the kinematic rate limit", async () => {
    const body = await humanFixtureBody("m-average");
    const ctx = motionActionContext(body, {});

    // Closed back-and-forth segment of 0.2 m has total loop length 0.4 m; at 0.05 m/s => 8.0 s!
    const slow: number = requireMotionValue(humanStrokeTraceCycle(ctx, stroke, 0.05));
    assert.ok(nclose(slow, 8.0, 1e-6));

    const extremeFast: number = requireMotionValue(humanStrokeTraceCycle(ctx, stroke, 1000));
    const slightlyLessFast: number = requireMotionValue(humanStrokeTraceCycle(ctx, stroke, 500));
    assert.ok(extremeFast > 0.05);
    assert.ok(nclose(extremeFast, slightlyLessFast, 1e-9));
  });
});
