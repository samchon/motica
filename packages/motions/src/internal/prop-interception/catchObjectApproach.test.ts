import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineGravity } from "@automovie/engine";

import { meetFlight } from "./meetFlight";
import { tossFlight } from "./tossFlight";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

test("meets an incoming throw when the gap closes", () => {
  assert.equal(requireMotionValue(meetFlight("pass", 6, 3)), 2);
  assert.equal(requireMotionValue(meetFlight("pass", 1.25, 5)), 0.25);
});

test("refuses throws that start in reach or move away", () => {
  for (const [ahead, closing, reason] of [
    [0, 3, "the throw starts within the reach"],
    [6, 0, "the throw never comes within reach"],
    [6, -3, "the throw never comes within reach"],
  ] as const) {
    const declined = meetFlight("pass", ahead, closing);
    const finding = readMotionFinding(declined);
    assert.equal(declined.value, null);
    assert.equal(finding.kind, "reach");
    assert.equal(finding.axis, "partner");
    assert.equal(finding.value, "pass");
    assert.equal(finding.reason, reason);
  }
});

test("meets a self-toss on its descending pass", () => {
  const g: number = AutoMovieEngineGravity.STANDARD;
  // With one second of rise, a toss returns to launch height after two seconds.
  assert.equal(requireMotionValue(tossFlight("toss", g, 0)), 2);
  // From half a gravity unit below the catch height, the toss meets it at its apex.
  assert.equal(requireMotionValue(tossFlight("toss", g, -g / 2)), 1);
});

test("refuses a self-toss that falls or never reaches the catch height", () => {
  for (const [vy, fall] of [
    [0, 1],
    [1, -1],
  ] as const) {
    const declined = tossFlight("toss", vy, fall);
    const finding = readMotionFinding(declined);
    assert.equal(declined.value, null);
    assert.equal(finding.kind, "reach");
    assert.equal(finding.axis, "partner");
    assert.equal(finding.value, "toss");
  }
});
