import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionHumanPreparedInput } from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { admitHumanParts } from "./admitHumanParts";

function input(name: string, delay?: number): IAutoMovieMotionHumanPreparedInput {
  return { name, target: { type: "root", entity: "cart" }, ...(delay === undefined ? {} : { delay }) };
}

test("admits parts whose shared inputs read the same frame and delay", () => {
  const result: ReturnType<typeof admitHumanParts> = admitHumanParts(
    { subject: "ann" },
    {
      base: prepareHumanPart({ inputs: [input("cart")] }),
      parts: [
        prepareHumanPart({ inputs: [input("cart")] }),
        prepareHumanPart({ inputs: [input("bag")] }),
      ],
      phases: { end: 1 },
    },
  );
  assert.ok(result.success);
});

test("names a conflicting input by the part that repeats it, the base first", () => {
  const result: ReturnType<typeof admitHumanParts> = admitHumanParts(
    { subject: "ann" },
    {
      base: prepareHumanPart({ inputs: [input("cart")] }),
      parts: [
        prepareHumanPart({ inputs: [input("bag")] }),
        prepareHumanPart({ inputs: [input("bag"), input("cart", 0.25)] }),
      ],
      phases: { end: 1 },
    },
  );
  assert.ok(!result.success);
  assert.deepEqual(
    result.errors.map(({ kind, axis, value }) => [kind, axis, value]),
    [["parameter", "parts[1].inputs[1].name", "cart"]],
  );
});
