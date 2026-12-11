import assert from "node:assert/strict";
import { test } from "vitest";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { admitHumanModifiers } from "./admitHumanModifiers";

test("returns the modifier names of the base and parts in order", (): void => {
  assert.deepEqual(
    admitHumanModifiers([
      prepareHumanPart({ modifiers: ["breath"] }),
      prepareHumanPart({}),
      prepareHumanPart({ modifiers: ["nod", "sway"] }),
    ]),
    ["breath", "nod", "sway"],
  );
});

test("refuses a modifier named as an earlier one at the later part's name", (): void => {
  const declined: ReturnType<typeof admitHumanModifiers> = admitHumanModifiers([
        prepareHumanPart({}),
        prepareHumanPart({ modifiers: ["nod"] }),
        prepareHumanPart({ modifiers: ["sway", "nod"] }),
      ]);
  assert.ok(!Array.isArray(declined));
  assert.partialDeepStrictEqual(declined.finding, {
      kind: "parameter",
      axis: "parts[1].modifiers[1].name",
      value: "nod",
    },
  );
});
