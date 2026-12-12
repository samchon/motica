import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { prepareHumanFootPoint } from "../dance-choreography/prepareHumanFootPoint";
import { humanFootPitch } from "../foot-support/humanFootPitch";
import type { IHumanShuffle } from "./IHumanShuffle";
import { prepareHumanShufflePivotRise } from "./prepareHumanShufflePivotRise";
import { prepareStepHumanShuffle } from "./prepareStepHumanShuffle";
import { prepareSwingHumanShuffleFoot } from "./prepareSwingHumanShuffleFoot";

describe("prepareSwingHumanShuffleFoot", () => {
  test("lifts stepping feet, slides dragged trailing feet flat on the floor, and turns pivots on their pinned ball with the heel up", async () => {
    const body = await humanFixtureBody("m-average");
    const ctx = motionActionContext(body, {});
    const base: IHumanShuffle = {
      entry: { left: ctx.entry.feet.left, right: ctx.entry.feet.right },
      yaw: 0,
      count: 1,
      travel: { x: 0.25, y: 0, z: 0 },
      turn: 0,
      swap: false,
      bearing: false,
      first: "left",
      drag: true,
      clearance: 0.04,
      lift: 0,
      land: 0.3,
      span: 0.5,
      end: 0.8,
    };

    const step = prepareStepHumanShuffle(body, base);
    const feet = [base.entry, step(base.entry, 0)];

    const leadSwing = prepareSwingHumanShuffleFoot(body, base, feet, "left")(0);
    const dragSwing = prepareSwingHumanShuffleFoot(body, base, feet, "right")(0);
    assert.ok(leadSwing(0.5).ankle.y > base.entry.left.ankle.y + 0.02);
    assert.ok(nclose(dragSwing(0.5).ankle.y, base.entry.right.ankle.y, 1e-12));

    const pivotShuffle: IHumanShuffle = {
      ...base,
      travel: { x: 0, y: 0, z: 0 },
      turn: 60,
      pivot: "left",
      drag: false,
    };
    const pivotFeet = [
      pivotShuffle.entry,
      prepareStepHumanShuffle(body, pivotShuffle)(pivotShuffle.entry, 0),
    ];
    const pivotSwing = prepareSwingHumanShuffleFoot(body, pivotShuffle, pivotFeet, "left")(0);
    const ballOf = prepareHumanFootPoint(body, "left", "ball")();
    assert.ok(vclose(ballOf(pivotSwing(0)), ballOf(pivotSwing(0.5)), 1e-9));
    assert.ok(vclose(ballOf(pivotSwing(0)), ballOf(pivotSwing(1)), 1e-9));
    // The pivot turns on its ball with the heel up, flat only where the turn
    // is at rest.
    const flat: number = humanFootPitch(pivotShuffle.entry.left.rotation);
    const heelOf = prepareHumanFootPoint(body, "left", "heel")();
    assert.ok(nclose(humanFootPitch(pivotSwing(0).rotation), flat, 1e-9));
    assert.ok(nclose(humanFootPitch(pivotSwing(1).rotation), flat, 1e-9));
    assert.ok(
      nclose(
        flat - humanFootPitch(pivotSwing(0.5).rotation),
        prepareHumanShufflePivotRise(body, pivotShuffle, "left")(0, 0.5),
        1e-6,
      ),
    );
    assert.ok(heelOf(pivotSwing(0.5)).y > heelOf(pivotSwing(0)).y + 0.02);
  });
});
