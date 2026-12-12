import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanCarry, IAutoMovieMotionHumanPrepared } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { carry } from "./carry";

describe("carry", () => {
  test("yields the free opposite arm on one-handed carries, yields only head on two-handed carries, and slows loaded walks relative to push", async () => {
    const body = await humanFixtureBody("m-average");
    const destination = { x: 0, y: 0, z: 2.2 };

    const oneHand: IAutoMovieMotionHumanPrepared = requireMotionValue(carry(
      motionActionContext<IAutoMovieMotionHumanCarry.IParams>(body, {
        kind: "oneHand",
        hand: "right",
        load: 0.2,
        to: destination,
      }),
    ));
    assert.deepEqual(oneHand.yields, ["head", "leftArm", "leftHand"]);
    assert.ok(oneHand.events.some((e) => e.name === "held"));
    assert.ok(oneHand.events.some((e) => e.name === "arrive"));

    const twoHands: IAutoMovieMotionHumanPrepared = requireMotionValue(carry(
      motionActionContext<IAutoMovieMotionHumanCarry.IParams>(body, {
        kind: "twoHands",
        load: 0.25,
        to: destination,
      }),
    ));
    assert.deepEqual(twoHands.yields, ["head"]);

    const push: IAutoMovieMotionHumanPrepared = requireMotionValue(carry(
      motionActionContext<IAutoMovieMotionHumanCarry.IParams>(body, {
        kind: "push",
        load: 0.25,
        to: destination,
      }),
    ));
    assert.deepEqual(push.yields, ["head"]);
    // A held 25% body-mass load slows walking pace relative to pushing on wheels (Middleton et al. 2022 slows above 20%).
    assert.ok(twoHands.end > push.end);
  });

  test("refuses loads outside 0..0.25 of body mass", async () => {
    const body = await humanFixtureBody("m-average");
    for (const load of [-0.05, 0.3]) {
      const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(carry(
        motionActionContext<IAutoMovieMotionHumanCarry.IParams>(body, {
          kind: "oneHand",
          load,
          to: { x: 0, y: 0, z: 1.5 },
        }),
      ));
      assert.deepEqual([refusal.kind, refusal.axis], ["parameter", "load"]);
    }
  });
});
