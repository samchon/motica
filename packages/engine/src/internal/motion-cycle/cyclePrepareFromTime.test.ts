import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { cyclePrepareFromTime } from "./cyclePrepareFromTime";

describe("cyclePrepareFromTime", () => {
  const planned = cyclePrepareFromTime({ name: "c", frequency: 2, start: 1, end: 3, offset: 0.5 });
  assert.ok(planned.success);
  const cycle = planned.value;
  test("advances frequency turns per second inside the window and holds outside", () => {
    assert.equal(cycle.turns(0), 0.5);
    assert.equal(cycle.turns(1), 0.5);
    assert.equal(cycle.turns(2), 2.5);
    assert.equal(cycle.turns(3), 4.5);
    assert.equal(cycle.turns(9), 4.5);
  });
  test("reads one period inside the half-open window and none outside", () => {
    assert.equal(cycle.period(1), 0.5);
    assert.equal(cycle.period(2.9), 0.5);
    assert.equal(cycle.period(3), Infinity);
    assert.equal(cycle.period(0.5), Infinity);
  });
  test("inverts turns to time and returns the window's ends exactly", () => {
    assert.equal(cycle.when(0.5), 1);
    assert.equal(cycle.when(0), 1);
    assert.equal(cycle.when(1.5), 1.5);
    assert.equal(cycle.when(4.5), 3);
    assert.equal(cycle.when(4.6), Infinity);
  });
  test("runs forever without an end", () => {
    const result = cyclePrepareFromTime({ name: "o", frequency: 1, start: 0 });
    assert.ok(result.success);
    const open = result.value;
    assert.equal(open.turns(1e6), 1e6);
    assert.equal(open.when(1e6), 1e6);
  });
  test("refuses a frequency that is not positive and an end not after the start", () => {
    const frequency = cyclePrepareFromTime({ name: "z", frequency: 0, start: 0 });
    assert.ok(!frequency.success && frequency.value === null);
    assert.equal(frequency.errors[0]?.axis, "frequency");
    const end = cyclePrepareFromTime({ name: "z", frequency: 1, start: 2, end: 2 });
    assert.ok(!end.success && end.value === null);
    assert.deepEqual(end.errors[0]?.feasible, { kind: "range", minimum: 2, maximum: null, open: "minimum", unit: "s" });
    const both = cyclePrepareFromTime({ name: "z", frequency: 0, start: 2, end: 2 });
    assert.ok(!both.success && both.value === null);
    assert.deepEqual(both.errors.map(({ axis }) => axis), ["frequency", "end"]);
  });
});
