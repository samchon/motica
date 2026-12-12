import assert from "node:assert/strict";
import { nclose } from "@automovie/config";
import { test } from "vitest";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
} from "@automovie/interface";

import { AutoMovieMotionHumanHand } from "../../../../authoring/AutoMovieMotionHumanHand";
import { ORIGIN } from "../../../reference-frames/ORIGIN";
import { humanFixtureBody } from "../../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../../test/motions/motionActionContext";

const score: IAutoMovieMotionHumanHand.IMeasureVoice = {
  instrument: { type: "keys", prop: "piano", travel: 0.01 },
  notes: [
    { pitch: 60, time: 0.5, duration: 0 },
    { pitch: 128, time: 1, duration: 0.25 },
  ],
};

test("locates a missing instrument and independent score findings on the player", async (): Promise<void> => {
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(
    await humanFixtureBody("m-average"), {}, { subject: "player", offset: 3 },
  );
  const result: ReturnType<typeof AutoMovieMotionHumanHand.measureVoice> =
    AutoMovieMotionHumanHand.measureVoice(context, score);
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.deepEqual(result.errors.map((error: IAutoMovieMotionError): string => error.axis),
    ["instrument.prop", "notes[0].duration", "notes[1].pitch"]);
  assert.deepEqual(result.errors[0]!.feasible, { kind: "alternatives", values: [] });
  for (const [index, time] of [3, 3.5, 4].entries())
    assert.ok(nclose(result.errors[index]!.location!.filmTime!, time, 1e-12));
  for (const error of result.errors) {
    assert.equal(error.performer, "player");
    assert.equal(error.location?.subject, "player");
  }
});

test("reports independent hand and site errors before attempting a chord", async (): Promise<void> => {
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(
    await humanFixtureBody("m-average"), {}, {
      offset: 3,
      props: [{ subject: "piano", frame: ORIGIN, points: {} }],
    },
  );
  const result: ReturnType<typeof AutoMovieMotionHumanHand.measureVoice> =
    AutoMovieMotionHumanHand.measureVoice(context, {
      instrument: score.instrument,
      sides: ["right"],
      notes: [
        { pitch: 60, time: 0.25, duration: 0.5, side: "left" },
        { pitch: 62, time: 0.5, duration: 0.5, side: "right" },
      ],
    });
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.deepEqual(result.errors.map((error: IAutoMovieMotionError): string => error.axis),
    ["notes[0].side", "instrument.prop"]);
  assert.ok(nclose(result.errors[0]!.location!.filmTime!, 3.25, 1e-12));
  assert.ok(nclose(result.errors[1]!.location!.filmTime!, 3.5, 1e-12));
  assert.equal(result.errors[1]!.value, "key62");
});

test("prop registry corruption reaches the caller", async (): Promise<void> => {
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(
    await humanFixtureBody("m-average"), {},
  );
  const failure: Error = new Error("corrupt prop registry");
  assert.throws(() => AutoMovieMotionHumanHand.measureVoice({
    ...context,
    prop: (): never => { throw failure; },
  }, score), (error: unknown): boolean => error === failure);
});
