import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
} from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { prepareBearingTrunkBalance } from "./prepareBearingTrunkBalance";

describe("prepareBearingTrunkBalance", () => {
  const posture: IAutoMovieMotionHumanPosture = {
    root: { x: 0, y: 0.9, z: 0 },
    yaw: 0,
    pitch: 0,
    roll: 0,
    joints: {},
    limbs: {},
  };
  const contacts: IAutoMovieMotionHumanContactWindow[] = [
    { part: "leftFoot", kind: "plant", start: 0, end: 1, support: { kind: "ground" } },
    { part: "rightFoot", kind: "plant", start: 0, end: 1, support: { kind: "ground" } },
  ];
  const window: NonNullable<IAutoMovieMotionHumanBalance.Window> = {
    start: 1,
    end: 2,
    by: "trunk",
    weight: 1,
    ramp: { in: 0.25, out: 0.25 },
  };

  test("leaves every posture as it is without a balance window", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const write: IAutoMovieMotionHumanPrimitive["write"] = requireMotionValue(prepareBearingTrunkBalance(body, null, 3, contacts));
    for (const t of [0, 1.5, 3]) assert.equal(write(posture, t), posture);
  });

  test("returns the posture itself wherever the window's weight is zero", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const write: IAutoMovieMotionHumanPrimitive["write"] = requireMotionValue(prepareBearingTrunkBalance(body, window, 3, contacts));
    for (const t of [0, 0.999, 2, 2.5]) assert.equal(write(posture, t), posture);
  });

  test("moves the trunk only, never the pelvis, inside the window", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const leaning: IAutoMovieMotionHumanPosture = { ...posture, joints: { spine: [25, 0, 0] } };
    const written: IAutoMovieMotionHumanPosture = requireMotionValue(prepareBearingTrunkBalance(body, window, 3, contacts))(
      leaning,
      1.5,
    );
    assert.deepEqual(written.root, leaning.root);
    assert.equal(written.yaw, leaning.yaw);
    assert.equal(written.pitch, leaning.pitch);
    assert.equal(written.roll, leaning.roll);
  });
});
