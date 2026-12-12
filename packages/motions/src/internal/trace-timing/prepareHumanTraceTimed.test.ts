import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import type { IHumanTraceTimed } from "./IHumanTraceTimed";
import { prepareHumanTraceTimed } from "./prepareHumanTraceTimed";

describe("prepareHumanTraceTimed", async () => {
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(
    await humanFixtureBody("m-average"),
    {},
  );

  test("keeps a circle on its rim at the pass's size, in the frame's plane, closing where it began", () => {
    const radius: number = 0.06;
    const traced: IHumanTraceTimed = requireMotionValue(prepareHumanTraceTimed(context, {
      path: { type: "circle", radius },
      frame: {
        type: "world",
        transform: {
          position: { x: -0.15, y: 0.55 * context.body.measure.stature, z: 0.4 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        },
      },
      start: 0.5,
      end: 2.5,
      axis: "end",
      label: "after",
    }));
    // The pass is drawn at its size about the circle's centre.
    const rim: number = radius * traced.size.scale;
    for (let k: number = 0; k <= 10; ++k) {
      const point: IAutoMovieVector3 = traced.local(0.5 + (2 * k) / 10);
      // Within the sagitta of the 24 points the circle is drawn through.
      assert.ok(Math.abs(Math.hypot(point.x, point.z) - rim) <= 0.012 * rim, `${k}`);
      assert.ok(Math.abs(point.y) < 1e-9);
    }
    const first: IAutoMovieVector3 = traced.local(0.5);
    const last: IAutoMovieVector3 = traced.local(2.5);
    assert.ok(Math.hypot(first.x - last.x, first.y - last.y, first.z - last.z) < 1e-9);
  });

  test("refuses a window that does not close after it opens", () => {
    assert.equal(readMotionFinding(prepareHumanTraceTimed(context, {
        path: { type: "circle", radius: 0.06 },
        frame: { type: "world", transform: { position: { x: 0, y: 1, z: 0.4 }, rotation: { x: 0, y: 0, z: 0, w: 1 } } },
        start: 1,
        end: 1,
        axis: "end",
        label: "after",
      })).axis, "end");
  });
});
