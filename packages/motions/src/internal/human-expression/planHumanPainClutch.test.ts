import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanPrepared } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import type { AutoMovieMotionHumanExpression } from "../../everyday/AutoMovieMotionHumanExpression";
import { planHumanPainClutch } from "./planHumanPainClutch";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("planHumanPainClutch", () => {
  test("plans a self-grip on sternum and lower back with fixed 0.625 s reach, requested hold, and 0.5 s return", async () => {
    const body = await humanFixtureBody("m-average");
    const chest: IAutoMovieMotionHumanPrepared = requireMotionValue(planHumanPainClutch(
      motionActionContext<AutoMovieMotionHumanExpression.IPainClutch>(body, {
        site: "chest",
        hand: "right",
        hold: 0.8,
      }),
    ));
    assert.ok(Math.abs(chest.end - 1.925) <= 1e-12);
    assert.equal(chest.decisive, "grip");
    assert.ok(chest.contacts.some((c) => c.part === "rightHand" && c.kind === "grip"));

    const back: IAutoMovieMotionHumanPrepared = requireMotionValue(planHumanPainClutch(
      motionActionContext<AutoMovieMotionHumanExpression.IPainClutch>(body, {
        site: "back",
        hand: "left",
        hold: 0.5,
      }),
    ));
    assert.ok(Math.abs(back.end - 1.625) <= 1e-12);
    assert.ok(back.contacts.some((c) => c.part === "leftHand"));
  });

  test("refuses an occupied hand on axis 'hand' and a negative hold duration", async () => {
    const body = await humanFixtureBody("m-average");
    const occupied = motionActionContext<AutoMovieMotionHumanExpression.IPainClutch>(
      body,
      { site: "head", hand: "right" },
      { holds: { right: "cup" } },
    );
    const held: ReturnType<typeof readMotionFinding> = readMotionFinding(planHumanPainClutch(occupied));
    assert.deepEqual([held.kind, held.axis], ["affordance", "hand"]);
    const negative: ReturnType<typeof readMotionFinding> = readMotionFinding(planHumanPainClutch(
      motionActionContext<AutoMovieMotionHumanExpression.IPainClutch>(body, {
        site: "neck",
        hold: -0.2,
      }),
    ));
    assert.equal(negative.kind, "parameter");
  });
});
