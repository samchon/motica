import assert from "node:assert/strict";
import { nclose } from "@automovie/config";
import { test } from "vitest";
import { prepareReadHumanTime } from "./prepareReadHumanTime";

test("resolves the opening and closing seconds on the action clock", () => {
  const read: ReturnType<typeof prepareReadHumanTime> = prepareReadHumanTime({
    end: 3.5,
    events: [{ name: "open", time: 0 }, { name: "close", time: 3.5 }],
  });
  for (const [mark, time] of [[1, 3.5], ["open", 0], [0, 0], ["close", 3.5], [0.5, 1.75]] as const) {
    const result: ReturnType<typeof read> = read(mark);
    assert.equal(result.success, true);
    assert.ok(nclose(result.value, time, 1e-18));
  }
});

test("reports the requested event and the published alternatives", () => {
  const read: ReturnType<typeof prepareReadHumanTime> = prepareReadHumanTime({
    end: 3.5,
    events: [{ name: "pick", time: 0.25 }, { name: "place", time: 2.5 }],
  }, 5.5);
  const result: ReturnType<typeof read> = read("carry");
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.equal(result.errors.length, 1);
  const error: (typeof result.errors)[number] = result.errors[0]!;
  assert.equal(error.kind, "cut");
  assert.equal(error.axis, "event");
  assert.equal(error.value, "carry");
  assert.ok(nclose(error.location!.filmTime!, 5.5, 1e-12));
  assert.deepEqual(error.feasible, {
    kind: "alternatives",
    values: ["pick", "place"],
  });
});
