
import assert from "node:assert/strict";
import { test } from "vitest";
import { motionClockSequence } from "./motionClockSequence";

test("accumulates phase openings in order, including coincident openings", () => {
  const built: ReturnType<typeof motionClockSequence> = motionClockSequence([
    { name: "open", duration: 0.25 },
    { name: "marker", duration: 0 },
    { name: "close", duration: 0.5 },
  ]);
  assert.ok(built.success);
  const clock: typeof built.value = built.value;
  assert.deepEqual(clock.events(), [
    { name: "open", time: 0 },
    { name: "marker", time: 0.25 },
    { name: "close", time: 0.25 },
  ]);
  assert.equal(clock.end, 0.75);
  const failed: ReturnType<typeof motionClockSequence> =
    motionClockSequence([{ name: "reverse", duration: -0.5 }], 2);
  assert.ok(!failed.success);
  assert.equal(failed.value, null);
  assert.match(failed.errors[0]!.reason, /phase "reverse" has a negative length/);
  assert.equal(failed.errors[0]!.value, -0.5);
  assert.equal(failed.errors[0]!.axis, "phases[0].duration");
  assert.equal(failed.errors[0]!.location?.filmTime, 2);
});
