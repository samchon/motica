import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionError } from "@automovie/interface";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { readHumanOccupiedHand } from "./refuseHumanOccupiedHand";

describe("readHumanOccupiedHand", () => {
  test("offers the other hand when it is free", () => {
    const error: IAutoMovieMotionError = readMotionFinding(
      readHumanOccupiedHand("wave", "left", "cup", false),
    );
    assert.equal(error.kind, "affordance");
    assert.equal(error.axis, "hand");
    assert.equal(error.value, "left");
    assert.deepEqual(error.feasible, { kind: "alternatives", values: ["right"] });
    assert.equal(error.reason, "wave needs the left hand, which holds cup");
    assert.equal(
      error.fix,
      "put cup down or hand it over first, or perform wave with the free hand",
    );
  });

  test("offers no hand when both are occupied, and names when the hold began", () => {
    const error: IAutoMovieMotionError = readMotionFinding(
      readHumanOccupiedHand("write", "right", "pen", true, "pick-up"),
    );
    assert.deepEqual(error.feasible, { kind: "alternatives", values: [] });
    assert.equal(
      error.reason,
      "write needs the right hand, which holds pen since pick-up",
    );
  });
});
