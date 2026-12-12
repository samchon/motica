import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBearing } from "@automovie/interface";

import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { clasps } from "./clasps";

describe("clasps", () => {
  const place = { region: "sternum", offset: { out: 0, up: 0, forward: 0 } } as const;
  function key(holds: IAutoMovieMotionHumanBearing.ICoupleKey["holds"]): IAutoMovieMotionHumanBearing.ICoupleKey {
    return { turn: 0, pitch: 0, legs: [0, 0, 0], clings: [null, null], holds };
  }
  const bearerGrip = (role: "bearer" | "second"): IAutoMovieMotionHumanBearing.ICoupleHold => ({
    grips: { type: "bearer", role, region: "wristLeft" },
    place,
  });

  test("admits borne grips, the other wrist and the other bearer's region", () => {
    assert.equal(clasps(key([{ grips: { type: "own", region: "wristRight" }, place }, { grips: { type: "own", region: "wristLeft" }, place }]), "bearer", false, "key").success, true);
    assert.equal(clasps(key([{ grips: { type: "borne", region: "kneeLeft" }, place }, null]), "bearer", false, "key").success, true);
    assert.equal(clasps(key([bearerGrip("second"), null]), "bearer", true, "key").success, true);
    assert.equal(clasps(key([null, bearerGrip("bearer")]), "second", true, "key").success, true);
  });

  test("refuses a hand on its own wrist and offers the other", () => {
    for (const [i, holds, other] of [
      [0, [{ grips: { type: "own", region: "wristLeft" }, place }, null], "wristRight"],
      [1, [null, { grips: { type: "own", region: "wristRight" }, place }], "wristLeft"],
    ] as const) {
      const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(clasps(key(holds), "bearer", false, "key"));
      assert.equal(refusal.axis, `key.holds[${i}].grips.region`);
      assert.deepEqual(refusal.feasible, { kind: "alternatives", values: [other] });
    }
  });

  test("refuses a clasp on another bearer when no second bearer is named", () => {
    const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(clasps(key([null, bearerGrip("second")]), "bearer", false, "key"));
    assert.equal(refusal.axis, "key.holds[1].grips");
    assert.equal(refusal.feasible, null);
  });

  test("refuses a paired bearer's clasp on their own role and offers the other", () => {
    for (const own of ["bearer", "second"] as const) {
      const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(clasps(key([bearerGrip(own), null]), own, true, "secondKey"));
      assert.equal(refusal.axis, "secondKey.holds[0].grips");
      assert.deepEqual(refusal.feasible, { kind: "alternatives", values: [own === "bearer" ? "second" : "bearer"] });
    }
  });
});
