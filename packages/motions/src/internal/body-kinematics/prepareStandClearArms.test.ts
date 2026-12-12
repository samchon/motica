import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareStandStance } from "../foot-support/prepareStandStance";
import { prepareStandClearArms } from "./prepareStandClearArms";

describe("prepareStandClearArms", async () => {
  const body = await humanFixtureBody("m-average");
  const arms = prepareStandClearArms(body);

  test("keeps the relaxed arms over no stance", () => {
    assert.deepEqual(requireMotionValue(arms([])), body.relaxed);
  });

  test("keeps the quiet abduction over the quiet stance, whose hands hang clear", () => {
    const quiet = prepareStandStance(body)({ x: 0, y: 0, z: 0 }, 0, {});
    assert.deepEqual(requireMotionValue(arms([quiet])), body.relaxed);
  });

  test("never abducts an arm less than the quiet stance does", () => {
    const quiet = prepareStandStance(body)({ x: 0, y: 0, z: 0 }, 0, {});
    const wide = { ...quiet, joints: { ...quiet.joints, leftUpperLeg: [0, 25, 0] as [number, number, number], rightUpperLeg: [0, 25, 0] as [number, number, number] } };
    const hung: NonNullable<ReturnType<typeof arms>["value"]> = requireMotionValue(arms([quiet, wide]));
    assert.ok(hung.leftUpperArm![1] >= body.relaxed.leftUpperArm![1]);
    assert.ok(hung.rightUpperArm![1] >= body.relaxed.rightUpperArm![1]);
  });
});
