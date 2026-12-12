import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieMotionEvent } from "@automovie/interface";

import { prepareHumanPart } from "../../action-preparation/prepareHumanPart";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { entrainedTiming } from "./entrainedTiming";

describe("entrainedTiming", () => {
  const context: Pick<IAutoMovieMotionHumanActionContext, "offset" | "subject"> = { offset: 0, subject: "walker" };
  // A partner opening at 2 s: three steps of 0.5, 0.52 and 0.49 s, each
  // swinging 0.8 of it, listed out of time order among an unrelated event.
  const events: readonly IAutoMovieMotionEvent[] = [
    { name: "rightHeelStrike1", time: 2.4 },
    { name: "rightToeOff1", time: 2 },
    { name: "wave", time: 2.1 },
    { name: "leftToeOff2", time: 2.5 },
    { name: "leftHeelStrike2", time: 2.916 },
    { name: "rightToeOff3", time: 3.02 },
    { name: "rightHeelStrike3", time: 3.412 },
  ];

  test("times each step at the partner's toe-off and heel strike of its index from the first toe-off", () => {
    const timing: NonNullable<ReturnType<typeof entrainedTiming>["value"]> = requireMotionValue(entrainedTiming(context, prepareHumanPart({ events }), 3));
    const close = (a: readonly number[], b: readonly number[]): boolean =>
      a.length === b.length && a.every((x: number, i: number): boolean => Math.abs(x - b[i]!) < 1e-12);
    assert.ok(close(timing.lifts, [0, 0.5, 1.02]), `lifts ${timing.lifts}`);
    assert.ok(close(timing.lands, [0.4, 0.916, 1.412]), `lands ${timing.lands}`);
  });

  test("refuses on entrain a partner of another step count or whose feet do not land before the next lifts", () => {
    const count: IAutoMovieMotionError = readMotionFinding(entrainedTiming(context, prepareHumanPart({ events }), 4));
    assert.equal(count.path, "entrain");
    assert.equal(count.value, 3);
    const order: IAutoMovieMotionError = readMotionFinding(entrainedTiming(
      context,
      prepareHumanPart({
        events: events.map((event: IAutoMovieMotionEvent): IAutoMovieMotionEvent =>
          event.name === "rightHeelStrike1" ? { ...event, time: 2.6 } : event,
        ),
      }),
      3,
    ));
    assert.equal(order.path, "entrain");
    assert.equal(order.kind, "parameter");
  });
});
