import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanTether } from "@automovie/interface";


import { prepareHumanTetherLength } from "./prepareHumanTetherLength";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const ENDS = { from: "reel", to: { prop: "lure", point: "eye" } };

describe("prepareHumanTetherLength", () => {
  test("keeps a free line at its length whatever the driver travels", () => {
    const length: (paid: number) => number = requireMotionValue(prepareHumanTetherLength({ ...ENDS, id: "line", length: { kind: "free", metres: 2.5 } }));
    for (const paid of [0, 1, 40]) assert.equal(length(paid), 2.5, `paid ${paid}`);
  });

  test("reels a driven line in by its rate per unit of travel, down to none", () => {
    const tether: IAutoMovieMotionHumanTether = {
      ...ENDS,
      id: "line",
      length: { kind: "driven", metres: 3, articulation: { prop: "reel", point: "crank" }, per: 0.5 },
    };
    const length: (paid: number) => number = requireMotionValue(prepareHumanTetherLength(tether));
    for (const [paid, metres] of [[0, 3], [2, 2], [6, 0], [10, 0]] as const)
      assert.equal(length(paid), metres, `paid ${paid}`);
  });

  test("refuses a line with no line out in preparation, before any read", () => {
    for (const metres of [0, -1]) {
      const result: ReturnType<typeof prepareHumanTetherLength> =
        prepareHumanTetherLength({ ...ENDS, id: "line", length: { kind: "free", metres } });
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.equal(result.errors[0]?.axis, "tether");
      assert.equal(result.errors[0]?.value, metres);
    }
  });
});
