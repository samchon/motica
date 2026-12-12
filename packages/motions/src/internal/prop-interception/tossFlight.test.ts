import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineGravity } from "@automovie/engine";


import { tossFlight } from "./tossFlight";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("tossFlight", () => {
  test("lands at the chest height after the rise and fall of y = vy t - g t^2 / 2", () => {
    const g: number = AutoMovieEngineGravity.STANDARD;
    for (const [vy, fall] of [[3, 0], [3, 0.4], [2, -0.1]] as const) {
      const t = requireMotionValue(tossFlight("pat", vy, fall));
      assert.ok(Math.abs(vy * t - (g * t * t) / 2 + fall) < 1e-12, `vy ${vy} fall ${fall}`);
      assert.ok(t > vy / g, "lands after the apex");
    }
  });

  test("refuses a toss that does not rise or never reaches the chest", () => {
    for (const [vy, fall] of [[0, 1], [-1, 1], [1, -1]] as const) {
      const declined = tossFlight("pat", vy, fall);
      assert.equal(declined.value, null);
      assert.equal(readMotionFinding(declined).value, "pat");
    }
  });
});
