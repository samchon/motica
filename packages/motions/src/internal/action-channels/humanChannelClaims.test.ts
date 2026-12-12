import assert from "node:assert/strict";
import { test } from "vitest";
import type { AutoMovieMotionHumanChannelClaim } from "@automovie/interface";

import { humanChannelClaims } from "./humanChannelClaims";

test("covers a named claim and every digit of a named hand, and nothing else", () => {
  const claims: readonly AutoMovieMotionHumanChannelClaim[] = [
    "trunk",
    "leftHand",
    "rightIndex",
  ];
  const cases: [AutoMovieMotionHumanChannelClaim, boolean][] = [
    ["trunk", true],
    ["leftHand", true],
    ["rightIndex", true],
    // A whole hand covers each of its digits.
    ["leftThumb", true],
    ["leftLittle", true],
    // A digit covers neither its hand nor its neighbours.
    ["rightHand", false],
    ["rightThumb", false],
    ["rightMiddle", false],
    ["head", false],
    ["trunkTurn", true],
  ];
  for (const [claim, covered] of cases)
    assert.equal(humanChannelClaims(claims, claim), covered, claim);
  assert.equal(humanChannelClaims([], "leftThumb"), false);
  assert.equal(humanChannelClaims(["trunkTurn"], "trunk"), false);
});
