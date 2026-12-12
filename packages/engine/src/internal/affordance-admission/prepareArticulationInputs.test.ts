import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance } from "@automovie/interface";

import { prepareArticulationInputs } from "./prepareArticulationInputs";

const affordance = (value: object): IAutoMovieAffordance => value as IAutoMovieAffordance;

const door = affordance({ id: "door", kind: "hinge", travel: 90 });
const handle = affordance({
  id: "handle",
  kind: "hinge",
  travel: 180,
  follows: { id: "door", type: "ratio", ratio: 2, reversible: true },
});
const deck = affordance({ id: "deck", kind: "surface" });
// A two-joint follow cycle has no free degree.
const a = affordance({ id: "a", kind: "knob", travel: 1, follows: { id: "b", type: "ratio", ratio: 1, reversible: true } });
const b = affordance({ id: "b", kind: "knob", travel: 1, follows: { id: "a", type: "ratio", ratio: 1, reversible: true } });

const byId = new Map<string, IAutoMovieAffordance>(
  [door, handle, deck, a, b].map((at): [string, IAutoMovieAffordance] => [at.id, at]),
);

describe("prepareArticulationInputs", (): void => {
  test("every articulating joint reads through one shared link table", (): void => {
    const read = prepareArticulationInputs(byId);
    assert.deepEqual(read("door", 45), { success: true, value: { id: "door", travel: 45 } });
    assert.deepEqual(read("handle", 90), { success: true, value: { id: "door", travel: 45 } });
    const outside = read("door", 91);
    assert.ok(!outside.success);
    assert.deepEqual(
      outside.errors.map(({ type, path, id, travel }) => [type, path, id, travel]),
      [["range", '$input["door"]', "door", 91]],
    );
  });

  test("a surface, an unknown id or a cyclic chain is a bad reference", (): void => {
    const read = prepareArticulationInputs(byId);
    for (const id of ["deck", "missing", "a", "b"]) {
      const result = read(id, 0.5);
      assert.ok(!result.success);
      assert.deepEqual(
        result.errors.map(({ type, path, id, travel }) => [type, path, id, travel]),
        [["reference", `$input["${id}"]`, id, 0.5]],
      );
    }
  });
});
