
import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { HUMAN_RANGE_LEVEL_NAMES } from "../seeded-variation/HUMAN_RANGE_LEVEL_NAMES";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { HUMAN_REACH_LEAN_LIMIT } from "./HUMAN_REACH_LEAN_LIMIT";
import { prepareHumanRangeLean } from "./prepareHumanRangeLean";

test(
  "reads named and saved lean shares and refuses out-of-range scaling",
  () => {
    const ROUNDING: number = 1e-12;

    const lean = prepareHumanRangeLean();
    const share = (amount: Parameters<typeof lean>[0]): number =>
      requireMotionValue(lean(amount)) / HUMAN_REACH_LEAN_LIMIT;

    const expectedShares: readonly number[] = [0.1, 0.25, 0.5, 0.75, 0.9];
    assert.equal(HUMAN_RANGE_LEVEL_NAMES.length, expectedShares.length);
    assert.ok(
      HUMAN_RANGE_LEVEL_NAMES.every((level, index): boolean =>
        nclose(share(level), expectedShares[index]!, ROUNDING),
      ),
      "the level shares",
    );
    assert.ok(
      nclose(share({ level: "light", scale: 1.2 }), 0.3, ROUNDING),
      "a scaled level",
    );

    assert.match(readMotionFinding(lean({ level: "light", scale: 2 })).fix, /use the level half/);
    assert.match(readMotionFinding(lean({ level: "full", scale: 1.2 })).reason, /exceeds the whole range/);

    assert.ok(nclose(share({ type: "level", level: "half" }), 0.5, ROUNDING));
    assert.ok(nclose(share({ type: "scaled", level: "light", scale: 1.2 }), 0.3, ROUNDING));
    assert.ok(nclose(requireMotionValue(lean("half")), 0.5 * HUMAN_REACH_LEAN_LIMIT, ROUNDING));
  },
);
