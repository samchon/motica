
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionClock, IAutoMovieMotionError } from "@automovie/interface";

import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { motionClockPhrase } from "./motionClockPhrase";

describe("motionClockPhrase", (): void => {
  test("places each phase boundary at the running sum of the phase lengths", (): void => {
    const clock: IAutoMovieMotionClock = requireMotionValue(motionClockPhrase({ prepare: 0.3, delay: 0.1, attack: 0.25, follow: 0.05, hold: 0.2, retract: 0.4 }));
    assert.equal(clock.time("ready"), 0.3);
    assert.equal(clock.time("strokeStart"), 0.3 + 0.1);
    assert.equal(clock.time("stroke"), 0.3 + 0.1 + 0.25);
    assert.equal(clock.time("strokeEnd"), 0.3 + 0.1 + 0.25 + 0.05);
    assert.equal(clock.time("relax"), 0.3 + 0.1 + 0.25 + 0.05 + 0.2);
    assert.equal(clock.end, 0.3 + 0.1 + 0.25 + 0.05 + 0.2 + 0.4);
  });

  test("gives absent delay, follow and hold no length", (): void => {
    const clock: IAutoMovieMotionClock = requireMotionValue(motionClockPhrase({ prepare: 0.2, attack: 0.3, retract: 0.5 }));
    assert.equal(clock.time("strokeStart"), clock.time("ready"));
    assert.equal(clock.time("strokeEnd"), clock.time("stroke"));
    assert.equal(clock.time("relax"), clock.time("stroke"));
    assert.equal(clock.end, 1);
  });

  test("refuses a negative phase", (): void => {
    const result: ReturnType<typeof motionClockPhrase> = motionClockPhrase({
      prepare: 0.2, attack: 0.3, hold: -0.1, retract: 0.5,
    });
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]?.axis, "hold");
    assert.equal(result.errors[0]?.value, -0.1);
    assert.match(result.errors[0]!.reason, /negative length/);
  });

  test("names each negative phase and its value in authored order", (): void => {
    const result: ReturnType<typeof motionClockPhrase> = motionClockPhrase({
      prepare: 0.2, attack: 0.3, hold: -0.1, retract: -0.5,
    }, 3);
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    assert.deepEqual(result.errors.map((error: IAutoMovieMotionError): readonly [string, unknown, number | undefined] =>
      [error.axis, error.value, error.location?.filmTime]), [["hold", -0.1, 3], ["retract", -0.5, 3]]);
  });

  test("refuses a phrase without elapsed time", (): void => {
    const result: ReturnType<typeof motionClockPhrase> = motionClockPhrase({
      prepare: 0, attack: 0, retract: 0,
    });
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]?.value, 0);
  });
});
