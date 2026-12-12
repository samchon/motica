import assert from "node:assert/strict";
import { test } from "vitest";
import { prepareBaseHangingSwingPlan } from "./prepareBaseHangingSwingPlan";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";

test("refuses an entry that is not hanging", async () => {
  const context = motionActionContext(await humanFixtureBody("m-average"), {});
  assert.equal(readMotionFinding(prepareBaseHangingSwingPlan(context, { holds: [], amplitude: 30 }, 1)).axis, "base");
});

test("refuses a giant and an amplitude outside a half turn", async () => {
  const standing = motionActionContext(await humanFixtureBody("m-average"), {});
  const context = { ...standing, entry: { ...standing.entry, base: { kind: "hanging" as const } } };
  assert.equal(readMotionFinding(prepareBaseHangingSwingPlan(context, { holds: [], amplitude: "giant" }, 1)).axis, "amplitude");
  for (const amplitude of [-1, 181])
    assert.equal(readMotionFinding(prepareBaseHangingSwingPlan(context, { holds: [], amplitude }, 1)).axis, "amplitude", `${amplitude}`);
});

test("refuses holds that define no hinge", async () => {
  const standing = motionActionContext(await humanFixtureBody("m-average"), {});
  const context = { ...standing, entry: { ...standing.entry, base: { kind: "hanging" as const }, supports: [] } };
  // No grip, and three grips, define no one- or two-handed hinge.
  assert.equal(readMotionFinding(prepareBaseHangingSwingPlan(context, { holds: [], amplitude: 30 }, 1)).axis, "holds");
  const hold = { effector: { type: "hand" as const, side: "left" as const }, target: { type: "site" as const, entity: "bar", site: "bar" } };
  assert.equal(readMotionFinding(prepareBaseHangingSwingPlan(context, { holds: [hold, hold, hold], amplitude: 30 }, 1)).axis, "holds");
});
