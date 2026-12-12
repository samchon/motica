import { requireMotionValue } from "../test/motions/requireMotionValue";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareHumanBalanceLateralShift } from "./prepareHumanBalanceLateralShift";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");

describe("prepareHumanBalanceLateralShift", () => {
  test("maps positive shift to +90 deg heading and negative shift to -90 deg heading within the standing base", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const standing = motionActionContext(body, {});

    const left: NonNullable<ReturnType<typeof prepareHumanBalanceLateralShift>["value"]> = requireMotionValue(prepareHumanBalanceLateralShift(standing, 0.04));
    assert.deepEqual(left.toward, { type: "heading", azimuth: 90 });
    assert.ok(nclose(left.shift, 0.04, 1e-12));

    const right: NonNullable<ReturnType<typeof prepareHumanBalanceLateralShift>["value"]> = requireMotionValue(prepareHumanBalanceLateralShift(standing, -0.04));
    assert.deepEqual(right.toward, { type: "heading", azimuth: -90 });
    assert.ok(nclose(right.shift, 0.04, 1e-12));
  });

  test("refuses zero shift, non-standing entry, and shifts that push the centre of mass outside the base", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const standing = motionActionContext(body, {});
    const seated: typeof standing = motionActionContext(body, {}, { base: { kind: "seated" } });
    for (const [context, by, kind, axis] of [
      [standing, 0, "parameter", "by"],
      [seated, 0.04, "base", "base"],
      [standing, 0.8, "parameter", "by"],
    ] as const) {
      const result: ReturnType<typeof prepareHumanBalanceLateralShift> = prepareHumanBalanceLateralShift(context, by);
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
      assert.equal(result.value, null);
      assert.deepEqual([finding.kind, finding.axis], [kind, axis]);
    }
  });
});
