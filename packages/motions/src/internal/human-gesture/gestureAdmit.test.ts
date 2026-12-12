import type { IAutoMovieMotionHumanGesture, IAutoMovieMotionHumanTargetGrid } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

import { BOW } from "./gesture-admit/BOW";
import { DEEPEST_BOW } from "./gesture-admit/DEEPEST_BOW";
import { gestureAdmit } from "./gestureAdmit";
import type { IGestureStrokeRhythm } from "./IGestureStrokeRhythm";

const RHYTHM: IGestureStrokeRhythm = { cycles: 3, period: "beat" };

/** The fist's place in the pump fixtures: eye height, in line with the shoulder, near. */
const PLACE: IAutoMovieMotionHumanTargetGrid.Place = { height: "eye", lateral: "shoulder", distance: "near" };

describe("gestureAdmit", () => {
  test("takes the rhythm's cycles, no hold and the default bow when they are absent", () => {
    assert.deepEqual(requireMotionValue(gestureAdmit({ kind: "nod" }, RHYTHM, "right")), { cycles: 3, hold: 0, depth: BOW, sides: [] });
  });

  test("moves the named hand for a one-hand gesture, the dominant one when none is named, and both for a two-hand one", () => {
    assert.deepEqual(requireMotionValue(gestureAdmit({ kind: "wave" }, RHYTHM, "right")).sides, ["right"]);
    assert.deepEqual(requireMotionValue(gestureAdmit({ kind: "wave" }, RHYTHM, "left")).sides, ["left"]);
    assert.deepEqual(requireMotionValue(gestureAdmit({ kind: "wave", hand: "left" }, RHYTHM, "right")).sides, ["left"]);
    assert.deepEqual(requireMotionValue(gestureAdmit({ kind: "clap", hand: "left" }, RHYTHM, "right")).sides, ["left", "right"]);
  });

  test("admits a bow at its deepest and an authored count and hold", () => {
    assert.deepEqual(requireMotionValue(gestureAdmit({ kind: "bow", depth: DEEPEST_BOW, count: 2, hold: 0.5 }, RHYTHM, "right")), {
      cycles: 2,
      hold: 0.5,
      depth: DEEPEST_BOW,
      sides: [],
    });
  });

  test("admits a fist pump with its authored count and pump", () => {
    const pump: IAutoMovieMotionHumanGesture.IParamsPump = { place: PLACE, drop: 0.2 };
    assert.deepEqual(requireMotionValue(gestureAdmit({ kind: "fistPump", count: 2, pump }, RHYTHM, "right")), {
      cycles: 2,
      hold: 0,
      depth: BOW,
      sides: ["right"],
    });
  });

  test("refuses a count rounding below one, a negative hold, a bow past its deepest, a point without a target and a fist pump without its count, pump or a drop above zero", () => {
    const rows: ReadonlyArray<readonly [IAutoMovieMotionHumanGesture.IParams, string]> = [
      [{ kind: "wave", count: 0.4 }, "count"],
      [{ kind: "wave", hold: -0.1 }, "hold"],
      [{ kind: "bow", depth: DEEPEST_BOW + 1 }, "depth"],
      [{ kind: "bow", depth: -1 }, "depth"],
      [{ kind: "point" }, "target"],
      [{ kind: "fistPump", pump: { place: PLACE, drop: 0.2 } }, "count"],
      [{ kind: "fistPump", count: 2 }, "pump"],
      [{ kind: "fistPump", count: 2, pump: { place: PLACE, drop: 0 } }, "pump.drop"],
    ];
    for (const [params, axis] of rows) {
      const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(gestureAdmit(params, RHYTHM, "right"));
      assert.equal(refusal?.axis, axis);
    }
  });
});
