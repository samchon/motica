import assert from "node:assert/strict";
import { test } from "vitest";
import { prepareHumanTimedInfluence } from "./prepareHumanTimedInfluence";
import type { IAutoMovieMotionInfluence, IAutoMovieMotionError } from "@automovie/interface";
import { nclose } from "@automovie/config";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { readMotionFinding } from "../test/motions/readMotionFinding";

/** Instants `open` at 1 s, `close` at 3 s and `late` at 5 s. */
function at(instant: "open" | "close" | "late"): number {
  return { open: 1, close: 3, late: 5 }[instant];
}

function refused(
  result: ReturnType<typeof prepareHumanTimedInfluence>,
  axis: string,
  value: unknown,
): IAutoMovieMotionError {
  assert.ok(!result.success);
  assert.equal(result.value, null);
  const finding: IAutoMovieMotionError = readMotionFinding(result);
  assert.equal(finding.kind, "parameter");
  assert.equal(finding.axis, axis);
  assert.equal(finding.value, value);
  return finding;
}

test("opens and closes at its instants, with the authored ramps and peak", (): void => {
  const window: IAutoMovieMotionInfluence = requireMotionValue(
    prepareHumanTimedInfluence(at, { start: "open", end: "close", rise: 0.5, fall: 1.5, peak: 0 }),
  );
  assert.equal(window.start, 1);
  assert.equal(window.end, 3);
  assert.equal(window.rise, 0.5);
  assert.equal(window.fall, 1.5);
  assert.equal(window.peak, 0);
});

test("ramps an unramped window by one share of its length at each end, at full weight", (): void => {
  const short: IAutoMovieMotionInfluence = requireMotionValue(prepareHumanTimedInfluence(at, { start: "open", end: "close" }));
  const long: IAutoMovieMotionInfluence = requireMotionValue(prepareHumanTimedInfluence(at, { start: "open", end: "late" }));
  assert.ok(nclose(short.rise, short.fall, 0));
  assert.equal(short.peak, 1);
  // The default ramp scales with the window: twice the window, twice the ramp.
  assert.ok(nclose(long.rise, 2 * short.rise, 0));
  assert.ok(short.rise > 0 && short.rise < 1);
});

test("refuses a window that does not close after it opens", (): void => {
  refused(prepareHumanTimedInfluence(at, { start: "close", end: "close" }), "end", "close");
});

test("refuses a negative ramp, a fall past the window and a rise past what the fall leaves", (): void => {
  refused(prepareHumanTimedInfluence(at, { start: "open", end: "close", rise: 0, fall: -1 }), "fall", -1);
  refused(prepareHumanTimedInfluence(at, { start: "open", end: "close", rise: 0, fall: 2.5 }), "fall", 2.5);
  refused(prepareHumanTimedInfluence(at, { start: "open", end: "close", rise: -0.1, fall: 0 }), "rise", -0.1);
  // The 2 s window less a 0.5 s fall leaves the rise 1.5 s, so 1.6 s is refused.
  const finding: IAutoMovieMotionError = refused(
    prepareHumanTimedInfluence(at, { start: "open", end: "close", rise: 1.6, fall: 0.5 }), "rise", 1.6,
  );
  assert.deepEqual(finding.feasible, { kind: "range", minimum: 0, maximum: 1.5, unit: "s" });
  // Ramps that exactly fill the window are admitted.
  assert.equal(
    requireMotionValue(prepareHumanTimedInfluence(at, { start: "open", end: "close", rise: 1, fall: 1 })).fall,
    1,
  );
});

test("fills the window with ramps that meet at an inner instant when the rise is the rest of it", (): void => {
  // A punch's trunk turn rises from the start to the impact and falls from
  // the impact to the end. Read as two spans, these instants sum 1.1e-16 s
  // past the window, as the kickboxing round's novice uppercut did; given as
  // the window's rest after the fall, the rise fills it exactly.
  const instants: Record<"start" | "impact" | "end", number> = { start: 0.3, impact: 0.9, end: 1.1 };
  function at(instant: keyof typeof instants): number {
    return instants[instant];
  }
  const fall: number = instants.end - instants.impact;
  const window: number = instants.end - instants.start;
  const rest: number = window - fall;
  function fitted(rise: number, tail: number, expectedRise: number, expectedFall: number): void {
    const value: IAutoMovieMotionInfluence = requireMotionValue(
      prepareHumanTimedInfluence(at, { start: "start", end: "end", rise, fall: tail }),
    );
    assert.equal(value.start, 0.3);
    assert.equal(value.end, 1.1);
    assert.equal(value.peak, 1);
    assert.ok(nclose(value.rise, expectedRise, 0));
    assert.ok(nclose(value.fall, expectedFall, 0));
  }
  fitted(rest, fall, rest, fall);
  const apart: number = instants.impact - instants.start;
  assert.ok(apart > rest, "the case must overshoot its window by rounding");
  // A rise read apart overshoots only by that rounding: it is admitted and
  // pinned to the room the fall leaves, so the ramps still meet exactly.
  fitted(apart, fall, rest, fall);
  // A rise materially past the rest is still refused.
  refused(prepareHumanTimedInfluence(at, { start: "start", end: "end", rise: rest + 0.01, fall }), "rise", rest + 0.01);
  // A fall that overshoots the window by rounding is pinned to the window
  // before checking the rise, so a zero rise stays 0 rather than going negative.
  const wideFall: number = window + Number.EPSILON;
  fitted(0, wideFall, 0, window);
});

test("refuses a peak outside zero to one", (): void => {
  refused(prepareHumanTimedInfluence(at, { start: "open", end: "close", peak: 1.5 }), "peak", 1.5);
  refused(prepareHumanTimedInfluence(at, { start: "open", end: "close", peak: -0.5 }), "peak", -0.5);
});

test("reports independent ramp and peak findings at the placed action instants", (): void => {
  const result: ReturnType<typeof prepareHumanTimedInfluence> = prepareHumanTimedInfluence(
    at, { start: "open", end: "close", rise: -1, fall: 3, peak: 2 }, { subject: "dancer", offset: 4 },
  );
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.deepEqual(result.errors.map((error: IAutoMovieMotionError): string => error.path), ["fall", "rise", "peak"]);
  assert.deepEqual(result.errors.map((error: IAutoMovieMotionError): number | undefined => error.location?.filmTime), [7, 5, 5]);
  for (const finding of result.errors) assert.equal(finding.performer, "dancer");
});
