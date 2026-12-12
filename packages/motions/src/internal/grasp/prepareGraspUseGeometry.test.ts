import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { ORIGIN } from "../reference-frames/ORIGIN";
import { ZERO } from "../reference-frames/ZERO";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { testAffordance } from "../test/motions/testAffordance";
import { prepareGraspUseGeometry } from "./prepareGraspUseGeometry";

test("refuses a missing wear socket before the first grasp candidate", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const prop: IAutoMovieMotionHumanProp = {
    subject: "badge",
    frame: ORIGIN,
    points: {},
    affordances: [
      testAffordance("hold", "handle", ZERO),
      testAffordance("face", "surface", { ...ZERO, y: 0.01 }),
    ],
  };
  const context: IAutoMovieMotionHumanActionContext =
    motionActionContext(body, {}, { props: [prop], offset: 4 });
  const result: ReturnType<typeof prepareGraspUseGeometry> = prepareGraspUseGeometry({
    context,
    prop: prop.subject,
    handle: "hold",
    side: "right",
    use: { line: "worn", tip: "face", at: { region: "chestLeft" } },
  });
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors[0]!.axis, "prop");
  assert.equal(result.errors[0]!.location?.filmTime, 4);
  assert.deepEqual(result.errors[0]!.feasible, { kind: "alternatives", values: ["hold", "face"] });
});
