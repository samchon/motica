import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanRest } from "@automovie/interface";

import { admit } from "./admit";

describe("admit", (): void => {
  const refused = (
    left: IAutoMovieMotionHumanRest.Place,
    right: IAutoMovieMotionHumanRest.Place,
  ): unknown => {
    const report: ReturnType<typeof admit> = admit(left, right);
    if (report.success) return undefined;
    assert.equal(report.errors.length, 1);
    const failure: (typeof report.errors)[number] = report.errors[0]!;
    return [failure.axis, failure.value];
  };

  test("admits independent places and a both-hands place named for both", (): void => {
    for (const [left, right] of [
      ["side", "pocket"],
      ["hip", "hip"],
      ["crossed", "crossed"],
      ["claspedBehind", "claspedBehind"],
      ["chinRest", "elbowSupport"],
      ["elbowSupport", "chinRest"],
    ] as const)
      assert.equal(refused(left, right), undefined, `${left} ${right}`);
  });

  test("refuses a both-hands place named for one hand, naming that place", (): void => {
    assert.deepEqual(refused("crossed", "side"), ["rest", "crossed"]);
    assert.deepEqual(refused("hip", "behindHead"), ["rest", "behindHead"]);
    assert.deepEqual(refused("claspedFront", "claspedBehind"), ["rest", "claspedFront"]);
  });

  test("refuses an elbow support whose other hand is not under the chin", (): void => {
    assert.deepEqual(refused("elbowSupport", "side"), ["rest", "elbowSupport"]);
    assert.deepEqual(refused("pocket", "elbowSupport"), ["rest", "elbowSupport"]);
    assert.deepEqual(refused("elbowSupport", "elbowSupport"), ["rest", "elbowSupport"]);
  });
});
