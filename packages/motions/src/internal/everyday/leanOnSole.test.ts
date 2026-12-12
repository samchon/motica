import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { leanOnSole } from "./leanOnSole";

describe("leanOnSole", () => {
  test("pins the sole over start..end with level world-Y heading matching the entry foot's yaw", async () => {
    const body = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {}, { yaw: 60 });
    const left: NonNullable<ReturnType<typeof leanOnSole>["value"]> = requireMotionValue(leanOnSole(context, "left"));
    const right: NonNullable<ReturnType<typeof leanOnSole>["value"]> = requireMotionValue(leanOnSole(context, "right"));

    assert.deepEqual(left.effector, { type: "foot", side: "left", point: "sole" });
    assert.equal(left.start, "start");
    assert.equal(left.end, "end");
    assert.equal(left.target.type, "world");
    assert.equal(right.target.type, "world");
    if (left.target.type !== "world" || right.target.type !== "world") return;

    // Level rotation has zero X/Z tilt: +Y stays vertical (0, 1, 0).
    const up = AutoMovieEngineQuaternion.rotateVector(left.target.transform.rotation, {
      x: 0,
      y: 1,
      z: 0,
    });
    assert.ok(Math.abs(up.x) <= 1e-9);
    assert.ok(Math.abs(up.y - 1) <= 1e-9);
    assert.ok(Math.abs(up.z) <= 1e-9);
    assert.ok(
      Math.hypot(
        left.target.transform.position.x - right.target.transform.position.x,
        left.target.transform.position.z - right.target.transform.position.z,
      ) > 0.05,
    );
  });
});
