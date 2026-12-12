import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanTraceCircle,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { humanTracePathLayout } from "./humanTracePathLayout";

/** A 6 cm circle. */
const CIRCLE: IAutoMovieMotionHumanTraceCircle = { type: "circle", radius: 0.06 };

/** A level world frame at a point. */
function levelAt(position: IAutoMovieVector3): IAutoMovieMotionFrameTarget {
  return { type: "world", transform: { position, rotation: { x: 0, y: 0, z: 0, w: 1 } } };
}

describe("humanTracePathLayout", async () => {
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(
    await humanFixtureBody("m-average"),
    {},
  );
  const root: IAutoMovieVector3 = context.entry.posture.root;

  test("starts a near circle at the rim point nearest the performer and closes it there", () => {
    const centre: IAutoMovieVector3 = { x: -0.15, y: 0.55 * context.body.measure.stature, z: 0.4 };
    const points: IAutoMovieVector3[] = requireMotionValue(humanTracePathLayout(context, CIRCLE, levelAt(centre)));
    // Toward the entry root's horizontal direction from the centre.
    const toward: number = Math.atan2(root.z - centre.z, root.x - centre.x);
    const [first] = points;
    assert.ok(Math.abs(first!.x - 0.06 * Math.cos(toward)) < 1e-9);
    assert.ok(Math.abs(first!.y) < 1e-9);
    assert.ok(Math.abs(first!.z - 0.06 * Math.sin(toward)) < 1e-9);
    // The start repeats as the last via point, to the rounding of its angle.
    const last: IAutoMovieVector3 = points.at(-1)!;
    assert.ok(Math.hypot(last.x - first!.x, last.y - first!.y, last.z - first!.z) < 1e-12);
    for (const { x, y, z } of points) {
      assert.ok(Math.abs(Math.hypot(x, z) - 0.06) < 1e-9);
      assert.ok(Math.abs(y) < 1e-9);
    }
  });

  test("reads the nearest rim point in the frame's own axes when the frame is turned", () => {
    const turned: IAutoMovieMotionFrameTarget = {
      type: "world",
      transform: {
        position: { x: root.x, y: 1, z: root.z - 0.4 },
        rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(90),
      },
    };
    const [first]: IAutoMovieVector3[] = requireMotionValue(humanTracePathLayout(context, CIRCLE, turned));
    assert.ok(Math.abs(first!.x + 0.06) < 1e-9, `${first!.x}`);
    assert.ok(Math.abs(first!.z) < 1e-9, `${first!.z}`);
  });
});
