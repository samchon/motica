import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanSegment } from "@automovie/interface";


import { cutHolds } from "./cutHolds";

/** A hold of `prop` over `[start, end]`, placed by the action `entry`, if any. */
function held(
  prop: string,
  start: number,
  end: number,
  entry?: number,
  takeover?: Pick<IAutoMovieMotionHumanSegment.IHeld, "takenBy" | "riding">,
): IAutoMovieMotionHumanSegment.IHeld {
  return {
    side: "right",
    prop,
    fingers: {},
    start,
    end,
    ...(entry === undefined
      ? {}
      : { source: { entry } as unknown as IAutoMovieMotionHumanSegment }),
    ...(takeover ?? {}),
  };
}

/** A performer read only through its holds. */
function person(
  holds: IAutoMovieMotionHumanSegment.IHeld[],
): IAutoMovieMotionHumanSegment.IPerson {
  return { holds } as unknown as IAutoMovieMotionHumanSegment.IPerson;
}

describe("cutHolds", () => {
  test("drops the cut action's holds that start after its new end and keeps the rest in order", () => {
    const holds: IAutoMovieMotionHumanSegment.IHeld[] = [
      held("before", 0.5, 1, 2),
      held("at end", 1.5 + 5e-10, 3, 2),
      held("cut away", 1.6, 3, 2),
      held("other action", 1.6, 3, 3),
      held("declared", 2, 4),
      held("cut away too", 2.5, Infinity, 2),
    ];
    const cut: IAutoMovieMotionHumanSegment.IPerson = person(holds);
    cutHolds(cut, 2, 1.5).apply();
    assert.equal(cut.holds, holds);
    assert.deepEqual(
      cut.holds.map(({ prop }: IAutoMovieMotionHumanSegment.IHeld): string => prop),
      ["before", "at end", "other action", "declared"],
    );
  });

  test("hands back a hold the cut action would have taken over after its new end", () => {
    const taken: IAutoMovieMotionHumanSegment.IHeld = held("taken", 0, 2, undefined, {
      takenBy: 2,
      riding: true,
    });
    const cut: IAutoMovieMotionHumanSegment.IPerson = person([taken]);
    cutHolds(cut, 2, 1.5).apply();
    assert.deepEqual(
      [taken.end, taken.takenBy, taken.riding],
      [Infinity, undefined, undefined],
    );
    assert.deepEqual(cut.holds, [taken]);
  });

  test("keeps a takeover the cut action still reaches, or that another action made", () => {
    const reached: IAutoMovieMotionHumanSegment.IHeld = held("reached", 0, 1.5 + 5e-10, undefined, {
      takenBy: 2,
      riding: true,
    });
    const other: IAutoMovieMotionHumanSegment.IHeld = held("other", 0, 2, undefined, {
      takenBy: 3,
      riding: true,
    });
    const cut: IAutoMovieMotionHumanSegment.IPerson = person([reached, other]);
    cutHolds(cut, 2, 1.5).apply();
    assert.deepEqual(
      cut.holds.map(({
        prop,
        end,
        takenBy,
        riding,
      }: IAutoMovieMotionHumanSegment.IHeld): [
        string,
        number,
        number | undefined,
        boolean | undefined,
      ] => [
        prop,
        end,
        takenBy,
        riding,
      ]),
      [
        ["reached", 1.5 + 5e-10, 2, true],
        ["other", 2, 3, true],
      ],
    );
  });
});
