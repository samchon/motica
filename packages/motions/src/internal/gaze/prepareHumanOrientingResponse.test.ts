import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareHumanOrientingResponse } from "./prepareHumanOrientingResponse";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");

const HOLD_RANGE = {
  key: "look.hold",
  novice: 0.4,
  elite: 0.4,
  unit: "s" as const,
  source: { type: "provisional" as const, missing: "test hold" },
};

describe("prepareHumanOrientingResponse", () => {
  test("places react, turn, and track phases in order and fits them within an explicit duration", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const context = motionActionContext(body, {}, { seed: "orient-unit" });
    const target = {
      type: "world" as const,
      transform: {
        position: { x: 1.5, y: 1.6, z: 3 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
    };

    const uncued = requireMotionValue(prepareHumanOrientingResponse(context, {
      target,
      hold: HOLD_RANGE,
    }));
    assert.equal(uncued.phases.time("turn"), 0);
    assert.ok(uncued.phases.time("track") > 0);
    assert.ok(nclose(uncued.phases.end - uncued.phases.time("track"), 0.4, 1e-6));

    // Fixed duration bounds the entire orienting clock exactly.
    const fitted = requireMotionValue(prepareHumanOrientingResponse(context, {
      target,
      hold: HOLD_RANGE,
      cue: "signal",
      duration: 1.2,
    }));
    assert.ok(fitted.phases.time("turn") > 0);
    assert.ok(nclose(fitted.phases.end, 1.2, 1e-9));
  });

  test("refuses an uncued target outside the declared field of view and non-positive duration", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const context = motionActionContext(body, {});
    const behind = {
      type: "world" as const,
      transform: {
        position: { x: 0, y: 1.6, z: -3 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
    };
    const yaw = readMotionFinding(prepareHumanOrientingResponse(context, {
          target: behind,
          hold: HOLD_RANGE,
          field: 60,
        }));
    assert.deepEqual([yaw.kind, yaw.path], ["parameter", "yaw"]);
    const duration = readMotionFinding(prepareHumanOrientingResponse(context, {
          target: {
            type: "world",
            transform: {
              position: { x: 0, y: 1.6, z: 3 },
              rotation: { x: 0, y: 0, z: 0, w: 1 },
            },
          },
          hold: HOLD_RANGE,
          duration: 0,
        }));
    assert.deepEqual([duration.kind, duration.path], ["parameter", "duration"]);
  });
});
