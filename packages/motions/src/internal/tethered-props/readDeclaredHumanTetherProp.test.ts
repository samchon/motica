import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanProp } from "@automovie/interface";

import { standingPerformanceState } from "../test/motions/standingPerformanceState";
import { readDeclaredHumanTetherProp } from "./readDeclaredHumanTetherProp";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("readDeclaredHumanTetherProp", async () => {
  const rod: IAutoMovieMotionHumanProp = {
    subject: "rod",
    fixed: true,
    frame: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    points: {},
  };
  const { state } = await standingPerformanceState([rod]);

  test("returns the prop when its state is found", () => {
    assert.equal(requireMotionValue(readDeclaredHumanTetherProp(state.props[0], "rod")), rod);
  });

  test("refuses an absent prop state on the tether axis", () => {
    const result: ReturnType<typeof readDeclaredHumanTetherProp> =
      readDeclaredHumanTetherProp(undefined, "ghost");
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]?.axis, "tether");
    assert.equal(result.errors[0]?.value, "ghost");
  });
});
