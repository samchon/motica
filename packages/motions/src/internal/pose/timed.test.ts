import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";

import { motionClock } from "../phase-clock/motionClock";
import { readAuthoredHumanPhases } from "../phase-clock/readAuthoredHumanPhases";
import { preparePoseKeyTimes } from "./timed";
import { requireMotionValue } from "../test/motions/requireMotionValue";

test("places named pose keys at their authored seconds", () => {
  assert.deepEqual(
    requireMotionValue(preparePoseKeyTimes(phases(), [{ time: "start" }, { time: "touch" }, { time: "end" }])),
    [0, 1.25, 4],
  );
});

test("refuses a single key before reading its instant", () => {
  const result: ReturnType<typeof preparePoseKeyTimes> = preparePoseKeyTimes(phases(), [{ time: "absent" }]);
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors[0]?.axis, "keys");
  assert.equal(result.errors[0]?.value, 1);
  assert.deepEqual(result.errors[0]?.feasible, {
    kind: "range", minimum: 2, maximum: null, unit: "",
  });
});

test("refuses equal and reversed key seconds with a strict lower bound", (): void => {
  for (const instant of ["touch", "start"]) {
    const result: ReturnType<typeof preparePoseKeyTimes> =
      preparePoseKeyTimes(phases(), [{ time: "touch" }, { time: instant }]);
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]?.axis, "keys[1].time");
    assert.equal(result.errors[0]?.value, instant);
    assert.deepEqual(result.errors[0]?.feasible, {
      kind: "range", minimum: 1.25, maximum: null, unit: "s", open: "minimum",
    });
  }
});

function phases(): IAutoMovieMotionHumanPhases<string> {
  return readAuthoredHumanPhases(motionClock(4, [{ name: "touch", time: 1.25 }]), {
    aliases: [],
    silent: [],
    uses: [],
  });
}
