import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionPlan, IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import type { IBalanced } from "../law/human-physics/IBalanced";
import { motionActionContext } from "../test/motions/motionActionContext";
import { supportBalance } from "./supportBalance";

test("keeps the original support without certifying an incomplete balance request", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context: ReturnType<typeof motionActionContext<IBalanced>> =
    motionActionContext(body, { balance: {} });
  const plan: IAutoMovieMotionHumanActionPlan = {
    end: 1, events: [], contacts: [], posture: () => context.entry.posture,
  };
  const result: ReturnType<typeof supportBalance> = supportBalance(context, plan);
  assert.ok(!result.success);
  assert.deepEqual(result.errors.map((finding: IAutoMovieMotionError): string => finding.axis), ["balance.by", "balance.from", "balance.to"]);
  assert.equal(result.value, plan);
});
