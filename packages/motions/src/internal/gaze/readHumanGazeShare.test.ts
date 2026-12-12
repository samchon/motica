import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionHumanGaze } from "@automovie/interface";

import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { readHumanGazeShare } from "./readHumanGazeShare";

const face = (subject: string, start: number, end?: number): IAutoMovieMotionHumanGaze.ILayer => ({
  target: { kind: "person", subject, region: "face" },
  start,
  ...(end === undefined ? {} : { end }),
});
const away = (start: number): IAutoMovieMotionHumanGaze.ILayer => ({
  target: { kind: "point", at: { x: 1, y: 1.6, z: 2 }, frame: "performer" },
  start,
});

test("sums the seconds spent on faces over the window's length, a gap between them looking at no one", () => {
  // Three one-second glances in a 3.5 s window leave half a second unspent.
  const layers = [face("b", 0.5, 1.5), face("c", 1.5, 2.5), face("a", 3, 4)];
  assert.ok(Math.abs(requireMotionValue(readHumanGazeShare({ layers, start: 0.5, end: 4 })) - 3 / 3.5) < 1e-12);
});

test("ends an open face glance where the next layer starts and counts no look away", () => {
  assert.equal(requireMotionValue(readHumanGazeShare({ layers: [face("b", 0), away(1)], start: 0, end: 2 })), 0.5);
});

test("counts a glance that began before the window only from the window's start", () => {
  assert.equal(requireMotionValue(readHumanGazeShare({ layers: [face("b", 0, 2)], start: 1, end: 3 })), 0.5);
  assert.equal(requireMotionValue(readHumanGazeShare({ layers: [face("b", 0, 2)], start: 2, end: 3 })), 0);
});

test("refuses a window that does not end after it starts", () => {
  assert.equal(
    readMotionFinding(readHumanGazeShare({ layers: [], start: 1, end: 1 })).path,
    "end",
  );
});
