import assert from "node:assert/strict";
import { describe, test } from "vitest";

import type { ISelectorPlan } from "./ISelectorPlan";
import type { ObjectRowReader } from "./ObjectRowReader";
import { bindSelectorPlan } from "./bindSelectorPlan";

describe("bindSelectorPlan", (): void => {
  test("binds a fixed selector to no slots and an empty row", (): void => {
    const bound: (readonly number[])[] = [];
    const plan: ISelectorPlan = {
      keys: [],
      bind: (slots: readonly number[]) => {
        bound.push(slots);
        return (t: number, row: ObjectRowReader) => ({ success: true, value: { x: t, y: row(t).length, z: 0 } });
      },
    };
    const read = bindSelectorPlan(plan);
    assert.deepEqual(bound, [[]]);
    assert.deepEqual(read(0.25), { success: true, value: { x: 0.25, y: 0, z: 0 } });
  });

  test("binds an actor selector to its own channels' slots in the projected row", (): void => {
    let places: readonly number[] = [];
    const plan: ISelectorPlan = {
      objects: {
        keys: ["other", "mine:t", "mine:s"],
        project: (chosen: readonly number[]) => {
          places = chosen;
          return (t: number) => [[0, 0, 7], [t, 0, 0]];
        },
      },
      keys: ["mine:s", "missing", "mine:t"],
      bind: (slots: readonly number[]) => (t: number, row: ObjectRowReader) => {
        assert.deepEqual(slots, [0, -1, 1]);
        const values = row(t);
        return { success: true, value: { x: values[slots[2]!]![0]!, y: 0, z: values[slots[0]!]![2]! } };
      },
    };
    const read = bindSelectorPlan(plan);
    assert.deepEqual(places, [2, 1]);
    assert.deepEqual(read(0.5), { success: true, value: { x: 0.5, y: 0, z: 7 } });
  });
});
