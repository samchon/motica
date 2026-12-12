import type {
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { footwearEntryFixture } from "../test/motions/authoring/footwearEntryFixture";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareHumanReachFootwear } from "./prepareHumanReachFootwear";

test("the admitted threading plan transfers its shoe to the foot at clearance", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const { entry, shoe }: ReturnType<typeof footwearEntryFixture> = footwearEntryFixture(body);
  const opening: number = 2.1552;
  const clear: number = opening + 0.7056;
  const end: number = clear + 1.34;
  const plan: IAutoMovieMotionHumanActionPlan = requireMotionValue(prepareHumanReachFootwear(
    entry,
    { garment: shoe.subject, limb: "rightLeg", opening: "opening", direction: "on" },
    { opening, clear, end },
  ));
  assert.deepEqual(plan.wears, [{ prop: shoe.subject, bone: "rightFoot", start: clear / end }]);
});
