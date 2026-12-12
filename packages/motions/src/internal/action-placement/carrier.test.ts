import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanSegment } from "@automovie/interface";

import { carrier } from "./carrier";
import { isHumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";

describe("carrier", () => {
  // The carrying segment passes through untouched.
  const walking = { name: "walk" } as unknown as IAutoMovieMotionHumanSegment;
  const intent = { subject: "ana", capability: "wave" };

  test("finds the action the body performs as the layered one starts", () => {
    const asked: number[] = [];
    assert.equal(
      carrier((t: number) => (asked.push(t), walking), intent, 1.5),
      walking,
    );
    assert.deepEqual(asked, [1.5]);
  });

  test("refuses a layered action with nothing under it as a base", () => {
    assert.throws(
      () => carrier(() => undefined, intent, 1.25),
      (error: unknown): boolean =>
        isHumanMotionAbort(error) &&
        error.kind === "base" &&
        error.axis === "over" &&
        error.value === "wave" &&
        error.reason ===
          "wave is performed over an action, and ana performs none at 1.25 s",
    );
  });
});
