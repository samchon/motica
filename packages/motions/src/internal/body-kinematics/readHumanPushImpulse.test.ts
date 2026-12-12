import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";

import { readHumanPushImpulse } from "./readHumanPushImpulse";

test("refuses a window without positive duration before reading any push", () => {
  const context = { subject: "a", offset: 10 } as IAutoMovieMotionHumanActionContext;
  for (const end of [1, 0.5]) {
    const read = readHumanPushImpulse(context, { start: 1, end } as never);
    assert.equal(read.success, false);
    assert.deepEqual(read.success ? null : [read.errors[0]!.kind, read.errors[0]!.axis, read.errors[0]!.value], ["parameter", "end", end]);
    assert.equal(read.success ? null : read.errors[0]?.location?.filmTime, 11);
  }
});

test("refuses another performer's pushes unless they are passed explicitly", () => {
  const context = { subject: "a", offset: 0, performer: () => ({}) } as unknown as IAutoMovieMotionHumanActionContext;
  const read = readHumanPushImpulse(context, { start: 0, end: 1, subject: "b" } as never);
  assert.deepEqual(read.success ? null : [read.errors[0]!.kind, read.errors[0]!.axis], ["parameter", "pushes"]);
  const independent = readHumanPushImpulse(context, { start: 1, end: 0, subject: "b" });
  assert.ok(!independent.success);
  assert.deepEqual(independent.errors.map(({ path }) => path), ["end", "pushes"]);
});
