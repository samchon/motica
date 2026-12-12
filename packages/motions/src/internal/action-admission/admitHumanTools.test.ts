import assert from "node:assert/strict";
import { test } from "vitest";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { admitHumanTools } from "./admitHumanTools";

const SPOON = { prop: "spoon", side: "right", tip: "tip" } as const;

test("admits parts that wield the same tool or none", (): void => {
  assert.equal(admitHumanTools([
      prepareHumanPart({ wields: SPOON }),
      prepareHumanPart({}),
      prepareHumanPart({ wields: { ...SPOON } }),
    ]), undefined);
});

test("refuses a second tool and offers the first", (): void => {
  assert.partialDeepStrictEqual(admitHumanTools([
        prepareHumanPart({}),
        prepareHumanPart({ wields: SPOON }),
        prepareHumanPart({ wields: { prop: "fork", side: "left", tip: "tip" } }),
      ])?.finding, {
      kind: "parameter",
      axis: "parts[1].wields",
      feasible: { kind: "alternatives", values: ["spoon"] },
    },
  );
});
