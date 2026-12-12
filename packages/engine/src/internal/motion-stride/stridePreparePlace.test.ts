import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { stridePreparePlace } from "./stridePreparePlace";

const identity = { x: 0, y: 0, z: 0, w: 1 };
const base = {
  carrier: (t: number) => ({ translation: { x: 0, y: 0, z: t }, rotation: identity, scale: { x: 1, y: 1, z: 1 } }),
  mount: { x: 0, y: 0, z: 0 },
  lift: 0.1,
  start: 0,
  end: 4,
};

describe("stridePreparePlace", () => {
  test("refuses in order: no window, a reversed window, an overlap, a negative lift, a reversed plan", () => {
    const reasons = [
      stridePreparePlace({ ...base, stances: [] } as never),
      stridePreparePlace({ ...base, stances: [{ start: 1, end: 0 }] } as never),
      stridePreparePlace({ ...base, stances: [{ start: 0, end: 2 }, { start: 1, end: 3 }] } as never),
      stridePreparePlace({ ...base, lift: -1, stances: [{ start: 0, end: 1 }] } as never),
      stridePreparePlace({ ...base, end: -1, stances: [{ start: 0, end: 1 }] } as never),
    ].map((r) => (r.success ? "" : r.errors[0]!.reason));
    assert.deepEqual(reasons, [
      "no stance window is given",
      "stance 0 lifts at 0 s before it lands at 1 s",
      "stance 1 lands at 1 s before stance 0 lifts at 2 s",
      "the lift -1 m is negative",
      "the window ends at -1 s before it starts at 0 s",
    ]);
  });
  test("plants the given windows on level ground by default", () => {
    const placed = stridePreparePlace({ ...base, stances: [{ start: 0, end: 1 }, { start: 2, end: 4 }] } as never);
    assert.ok(placed.success);
    if (!placed.success) return;
    assert.deepEqual(placed.value.stances.map((s) => [s.index, s.position.y, s.position.z]), [[0, 0, 0.5], [1, 0, 3]]);
  });
});
