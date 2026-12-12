import assert from "node:assert/strict";
import { test } from "vitest";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { admitHumanBases } from "./admitHumanBases";

test("admits parts that end on one base or declare none", (): void => {
  assert.equal(admitHumanBases([
      prepareHumanPart({ ends: { kind: "lying" } }),
      prepareHumanPart({}),
      prepareHumanPart({ ends: { kind: "lying" } }),
    ]), undefined);
});

test("refuses a part ending on a different base at its own index", (): void => {
  assert.partialDeepStrictEqual(admitHumanBases([
        prepareHumanPart({ ends: { kind: "lying" } }),
        prepareHumanPart({}),
        prepareHumanPart({ ends: { kind: "standing" } }),
      ])?.finding, {
      kind: "parameter",
      axis: "parts[2].ends",
      value: { kind: "standing" },
    },
  );
});
