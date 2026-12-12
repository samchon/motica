import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanBase,
} from "@automovie/interface";
import { baseRoute } from "./baseRoute";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";

test("measures the time and footfalls from the stated stance regardless of entry", async () => {
  const body = await humanFixtureBody("m-average");
  const stance = motionActionContext(body, {}, {
    at: { x: 1.2, y: 0, z: 0 },
    yaw: 90,
  }).entry.posture;
  const halfTurn: number = (65 * Math.PI) / 180;
  const target: IAutoMovieMotionFrameTarget = {
    type: "world",
    transform: {
      position: { x: 2.67, y: 0, z: -0.3 },
      rotation: { x: 0, y: Math.sin(halfTurn), z: 0, w: Math.cos(halfTurn) },
    },
  };
  const reference: IAutoMovieMotionHumanBase.IRouted = requireMotionValue(baseRoute(
    motionActionContext(body, {}, { posture: stance }),
    { target },
  ));
  assert.ok(reference.duration > 0 && reference.steps > 0);
  assert.ok(reference.lastFootfall <= reference.duration);
  for (const entry of [{}, { at: { x: -3, y: 0, z: 1 }, yaw: 180 }]) {
    const context = motionActionContext(body, {}, entry);
    const routed: IAutoMovieMotionHumanBase.IRouted = requireMotionValue(baseRoute(context, { target, stance }));
    assert.ok(nclose(routed.duration, reference.duration, 1e-9));
    assert.equal(routed.steps, reference.steps);
    assert.ok(nclose(routed.lastFootfall, reference.lastFootfall, 1e-9));
  }
});
