import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanLogRoll, IAutoMovieVector3 } from "@automovie/interface";

import { count } from "./count";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

describe("count", () => {
  const pelvis: IAutoMovieVector3 = { x: 0, y: 0.1, z: 0 };
  const travel: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };
  const to = (
    x: number,
    end?: IAutoMovieMotionHumanLogRoll.End,
  ): IAutoMovieMotionHumanLogRoll => ({
    type: "to",
    to: { x, y: 0, z: 0 },
    toward: "left",
    ...(end === undefined ? {} : { end }),
  });

  test("returns an authored count of half turns unchanged", () => {
    assert.equal(
      requireMotionValue(count({ type: "halfTurns", halfTurns: 5, toward: "right" }, 0, 0.3, pelvis, travel)),
      5,
    );
  });

  test("rounds the distance along the roll to whole half turns", () => {
    // 0.95 m at 0.3 m per half turn: 3.17, so 3.
    assert.equal(requireMotionValue(count(to(0.95), 0, 0.3, pelvis, travel)), 3);
    // Only the distance along the travel direction counts.
    assert.equal(
      requireMotionValue(count({ type: "to", to: { x: 0.95, y: 0, z: 4 }, toward: "left" }, 0, 0.3, pelvis, travel)),
      3,
    );
  });

  test("keeps the facing parity: an even count keeps it, an odd one flips it", () => {
    // From supine (turn 0): ending prone needs an odd count, 3 fits.
    assert.equal(requireMotionValue(count(to(0.95, "prone"), 0, 0.3, pelvis, travel)), 3);
    // Ending supine needs an even count: 4 (1.2 m) lies nearer 0.95 m than 2 (0.6 m).
    assert.equal(requireMotionValue(count(to(0.95, "supine"), 0, 0.3, pelvis, travel)), 4);
    // 2 (0.6 m) lies nearer 0.85 m than 4 (1.2 m).
    assert.equal(requireMotionValue(count(to(0.85, "supine"), 0, 0.3, pelvis, travel)), 2);
    // From prone (turn 180): ending supine flips, so an odd count.
    assert.equal(requireMotionValue(count(to(0.95, "supine"), 180, 0.3, pelvis, travel)), 3);
  });

  test("never adjusts the parity below one half turn", () => {
    // 0.35 m rounds to 1; supine from supine needs even, and 0 is no roll.
    assert.equal(requireMotionValue(count(to(0.35, "supine"), 0, 0.3, pelvis, travel)), 2);
  });

  test("refuses a place within half a half turn", () => {
    for (const distance of [0.15, -1]) {
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(count(to(distance), 0, 0.3, pelvis, travel));
      assert.deepEqual([finding.kind, finding.axis], ["reach", "to"]);
    }
  });
});
