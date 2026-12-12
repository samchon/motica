import assert from "node:assert/strict";
import { test } from "vitest";
import { readProductionLiveWearableSoftBodies } from "./readProductionLiveWearableSoftBodies";

test("copies the authored order", () => {
  const selected: string[] = ["cape", "scarf"];
  const ordered: string[] = readProductionLiveWearableSoftBodies(selected);
  assert.deepEqual(ordered, ["cape", "scarf"]);
  assert.notEqual(ordered, selected);
});

test("refuses a repeated id", () => {
  assert.throws(
    () => readProductionLiveWearableSoftBodies(["cape", "scarf", "cape"]),
    {
      message:
        'the live wearable soft-body selection repeats domain id "cape".',
    },
  );
});
