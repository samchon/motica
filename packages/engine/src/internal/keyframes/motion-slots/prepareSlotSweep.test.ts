import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionSlot } from "@automovie/interface";

import { prepareSlotSweep } from "./prepareSlotSweep";

function claim(start: number, end: number, weight?: number): IAutoMovieMotionSlot.IClaim {
  return {
    entity: "bench",
    site: "seat",
    role: "seat",
    holder: { entity: "ann" },
    start,
    end,
    ...(weight === undefined ? {} : { weight }),
  };
}

describe("prepareSlotSweep", () => {
  const slot = (capacity: number, load: number): IAutoMovieMotionSlot.ISlot => ({
    site: "seat",
    roles: ["seat"],
    capacity,
    load,
  });
  const prepare = (capacity: number, load: number) => (claims: readonly IAutoMovieMotionSlot.IClaim[]): IAutoMovieMotionSlot.IError[] => {
    const errors: IAutoMovieMotionSlot.IError[] = [];
    prepareSlotSweep(slot(capacity, load))(claims.map((claim, index) => ({ claim, index })), errors);
    return errors;
  };

  test("admits windows that only touch, since a closing goes before an opening", () => {
    const sweep = prepare(1, 1);
    assert.deepEqual(sweep([claim(1, 2), claim(0, 1), claim(2, 3)]), []);
    assert.deepEqual(sweep([]), []);
  });

  test("refuses the open claims past capacity, the one beyond it last", () => {
    const later = claim(1, 3);
    const earlier = claim(0, 2);
    const errors = prepare(1, 10)([later, earlier]);
    assert.deepEqual(errors.map(({ cause, conflicts }) => ({ cause, conflicts })), [
      { cause: "capacity", conflicts: [earlier, later] },
    ]);
  });

  test("refuses the open claims whose weights sum past the load", () => {
    const heavy = claim(0, 2, 0.75);
    const light = claim(1, 3, 0.5);
    const sweep = prepare(2, 1);
    const errors = sweep([heavy, light]);
    assert.deepEqual(errors.map(({ cause, conflicts }) => ({ cause, conflicts })), [
      { cause: "load", conflicts: [heavy, light] },
    ]);
    // An unweighted claim adds nothing, and a sum at the load is admitted.
    assert.deepEqual(sweep([heavy, claim(1, 3)]), []);
    assert.deepEqual(sweep([heavy, claim(1, 3, 0.25)]), []);
  });
});
