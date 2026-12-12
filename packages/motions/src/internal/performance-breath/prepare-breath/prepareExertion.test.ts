
import assert from "node:assert/strict";
import { test } from "vitest";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { admitExertion } from "./admitExertion";
import { prepareExertion } from "./prepareExertion";

test("reads no drive and no integral without bouts", () => {
  assert.deepEqual(prepareExertion([])(12), { drive: 0, driven: 0 });
});

test("drives at the level cubed over the ramp and integrates it exactly", () => {
  const read: ReturnType<typeof prepareExertion> = prepareExertion(requireMotionValue(admitExertion([{ level: 1, start: 0, end: 1000 }])));
  // Over the 60 s ramp the drive is (t / 60)^3, whose integral is t^4 / 240.
  assert.equal(read(30).drive, 0.125);
  assert.ok(Math.abs(read(30).driven - 30 ** 4 / (4 * 60 ** 3)) < 1e-9);
  // At full drive the integral grows by one per second.
  assert.ok(Math.abs(read(160).driven - read(60).driven - 100) < 1e-9);
  // Before the bout starts nothing is driven.
  assert.deepEqual(read(-5), { drive: 0, driven: 0 });
});

test("reads the same value in any order", () => {
  const read: ReturnType<typeof prepareExertion> = prepareExertion(requireMotionValue(admitExertion([{ level: 0.5, start: 10, end: 80, recovery: 30 }])));
  const times: number[] = [0, 15, 70, 95, 200, -40];
  const forward = times.map(read);
  const backward = [...times].reverse().map(read).reverse();
  assert.deepEqual(forward, backward);
});
