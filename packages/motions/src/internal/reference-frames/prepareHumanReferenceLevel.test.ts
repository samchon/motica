import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import type { IAutoMovieMotionFrameTargetWorld, IAutoMovieMotionHumanActionContext } from "@automovie/interface";

import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareHumanReferenceLevel } from "./prepareHumanReferenceLevel";

/** A world frame turned about +X by `degrees`. */
function tilted(degrees: number): IAutoMovieMotionFrameTargetWorld {
  const half: number = (degrees * Math.PI) / 360;
  return {
    type: "world" as const,
    transform: { position: { x: 0, y: 0, z: 0 }, rotation: { x: Math.sin(half), y: 0, z: 0, w: Math.cos(half) } },
  };
}
async function level(degrees: number): Promise<boolean> {
  const context: IAutoMovieMotionHumanActionContext =
    motionActionContext(await humanFixtureBody("m-average"), {});
  return requireMotionValue(prepareHumanReferenceLevel(context, { target: tilted(degrees) })(0));
}

describe("prepareHumanReferenceLevel", () => {
  test("accepts an upright frame and one tilted within the film's half-degree refinement", async (): Promise<void> => {
    assert.equal(await level(0), true);
    assert.equal(await level(0.4), true);
    assert.equal(await level(-0.4), true);
  });

  test("refuses a frame tilted past the refinement angle, and one on its side or upside down", async (): Promise<void> => {
    assert.equal(await level(0.6), false);
    assert.equal(await level(90), false);
    assert.equal(await level(180), false);
  });
});
