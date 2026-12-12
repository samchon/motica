import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody, IAutoMovieMotionHumanPrepared } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { AutoMovieMotionHumanFloor } from "../../floor/AutoMovieMotionHumanFloor";

/** Read a required event at its action-relative second. */
function cue(plan: IAutoMovieMotionHumanPrepared, name: string): number {
  const found = plan.events.find((event): boolean => event.name === name);
  assert.ok(found, name);
  return found.time;
}

describe("floorCrabWalk", () => {
  async function walks() {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context = motionActionContext(body, { to: { x: 0, y: 0, z: 0.16 * body.measure.stature } });
    const oneStride: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanFloor.crabWalk(context));
    const crab: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanFloor.crabWalk({
      ...context,
      params: { to: { ...context.params.to, z: 0.2 * body.measure.stature } },
    }));
    return { oneStride, crab };
  }

  test("takes two cycles for travel just beyond one stride, on the same settling clock", async () => {
    const { oneStride, crab } = await walks();
    const settled: number = cue(crab, "settled");
    const arrived: number = cue(crab, "arrived");
    assert.ok(nclose(settled, cue(oneStride, "settled")));
    assert.ok(nclose(arrived - settled, 2 * (oneStride.end - settled)));
    assert.ok(nclose(arrived, crab.end));
  });

  test("bears diagonal partners together, one plant per cycle", async () => {
    const { crab } = await walks();
    const hand = crab.contacts.filter(({ part, kind }) => part === "rightHand" && kind === "plant");
    const foot = crab.contacts.filter(({ part, kind }) => part === "leftFoot" && kind === "plant");
    assert.equal(hand.length, 2);
    assert.equal(foot.length, hand.length);
    assert.ok(hand.every(({ start, end }, i) => nclose(start, foot[i]!.start) && nclose(end, foot[i]!.end)));
  });
});
