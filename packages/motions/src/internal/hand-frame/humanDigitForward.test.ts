import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieMotionHumanHand } from "@automovie/interface";

import { prepareHumanHandTip } from "../collider-placement/prepareHumanHandTip";
import { projectHumanHandAlignment } from "../hand-kinematics/projectHumanHandAlignment";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";

const SURFACES: readonly IAutoMovieMotionHumanHand.DigitSurface[] = [
  "thumbTip",
  "thumbPad",
  "indexTip",
  "indexPad",
  "middleTip",
  "middlePad",
  "ringTip",
  "ringPad",
  "littleTip",
  "littlePad",
];

describe("humanDigitForward", () => {
  // The ritual's sign of the cross lays a flat hand's middle pad on the
  // forehead: the palm's normal lies along a flat pad's normal, so as the
  // pad's forward it fixed no turn.
  test("gives every digit surface of a flat hand a forward across its normal", async () => {
    const body = await humanFixtureBody("m-average");
    for (const side of ["left", "right"] as const)
      for (const surface of SURFACES) {
        const frame = prepareHumanHandTip(body, side, "flat", surface)(0);
        const across: number = Math.abs(
          AutoMovieEngineVector3.dot(
            AutoMovieEngineVector3.normalize(frame.normal),
            frame.forward,
          ),
        );
        assert.ok(across < Math.cos(Math.PI / 6), `${side} ${surface}: |normal · forward| ${across}`);
        assert.notEqual(projectHumanHandAlignment(frame), undefined, `${side} ${surface} aligns`);
      }
  });
});
