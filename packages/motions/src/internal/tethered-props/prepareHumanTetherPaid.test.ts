import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanTetherDriven,
} from "@automovie/interface";

import { standingPerformanceState } from "../test/motions/standingPerformanceState";
import { prepareHumanTetherPaid } from "./prepareHumanTetherPaid";

describe("prepareHumanTetherPaid", async () => {
  const reel: IAutoMovieMotionHumanProp = {
    subject: "reel",
    fixed: true,
    frame: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    points: {},
    tracks: [{ articulation: "crank", start: 0, travel: (t: number): number => 10 * t }],
  };
  const { state } = await standingPerformanceState([reel]);
  const driven: IAutoMovieMotionHumanTetherDriven = {
    kind: "driven",
    metres: 5,
    articulation: { prop: "reel", point: "crank" },
    per: 0.1,
  };

  test("reads zero before the tied start instant and samples articulation travel from start onward", () => {
    const tied: Pick<IAutoMovieMotionHumanPerformanceState.ITethered, "start" | "owner" | "tether"> = {
      owner: reel,
      tether: { id: "line", from: "tip", to: { prop: "lure", point: "eye" }, length: driven },
      start: 0.5,
    };
    const paid = prepareHumanTetherPaid(state, driven, tied, reel);
    assert.equal(paid(0.49), 0);
    assert.ok(Math.abs(paid(0.5) - 5) < 1e-12);
    assert.ok(Math.abs(paid(1.2) - 12) < 1e-12);
  });
});
