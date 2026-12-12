import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody, IAutoMovieMotionHumanKneel } from "@automovie/interface";

import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { placeHumanActionResult } from "../../action-preparation/placeHumanActionResult";
import { planKneel } from "./planKneel";

describe("planKneel", () => {
  async function seconds(params: IAutoMovieMotionHumanKneel.IParams): Promise<number> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context = motionActionContext(body, params, { seed: "plan-kneel" });
    return requireMotionValue(placeHumanActionResult(planKneel(context, "free"), context)).end;
  }

  test("lengthens the action by exactly the added hold, the held key taking no manner scaling", async () => {
    for (const kind of ["one", "both", "sitBack"] as const) {
      const short: number = await seconds({ kind, hold: 0.5, rise: false });
      const long: number = await seconds({ kind, hold: 1.25, rise: false });
      assert.ok(Math.abs(long - short - 0.75) <= 1e-9, `${kind}: ${long - short}`);
    }
  });

  test("adds the rise after the hold only when asked to rise", async () => {
    const stay: number = await seconds({ kind: "one", hold: 0.5, rise: false });
    const rise: number = await seconds({ kind: "one", hold: 0.5, rise: true });
    assert.ok(rise > stay);
  });

  test("admits a zero hold and refuses a negative one on the hold axis", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    assert.ok((await seconds({ hold: 0, rise: false })) > 0);
    const denied = planKneel(motionActionContext(body, { hold: -0.01 }), "free");
    assert.ok(!denied.success && denied.value === null);
    const refusal = denied.errors[0];
    assert.equal(refusal?.kind, "parameter");
    assert.equal(refusal?.axis, "hold");
  });

  test("rests only a free hand on its thigh: a hand holding a prop keeps its arm (#4987)", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const params: IAutoMovieMotionHumanKneel.IParams = { kind: "both", hold: 0.5, rise: false };
    const context = motionActionContext(
      body,
      params,
      { seed: "plan-kneel", holds: { right: "cup" } },
    );
    const plan = requireMotionValue(planKneel(context));
    const knelt = plan.posture(plan.end).joints;
    const entered = context.entry.posture.joints;
    for (const bone of ["rightUpperArm", "rightLowerArm"] as const)
      assert.deepEqual(knelt[bone], entered[bone], `the holding ${bone} keeps its entry articulation`);
    // The kneel opens a free hand flat on its thigh and leaves a holding one
    // unwritten, with the custody that holds the prop.
    assert.equal(knelt.rightHand, undefined, "the holding hand is not opened onto the thigh");
    assert.ok(knelt.leftHand !== undefined, "the free hand opens onto its thigh");
    assert.notDeepEqual(knelt.leftUpperArm, entered.leftUpperArm, "the free left arm lowers its hand to the thigh");
  });
});
