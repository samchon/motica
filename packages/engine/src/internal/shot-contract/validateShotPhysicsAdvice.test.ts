import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieShotPhysicsAdvice } from "@automovie/interface";

import { validateShotPhysicsAdvice } from "./validateShotPhysicsAdvice";

const proposal = { kind: "bounce", restitution: 0.4, normal: { x: 0, y: 1, z: 0 } } as unknown as IAutoMovieShotPhysicsAdvice["proposal"];
const reordered = { normal: { z: 0, y: 1, x: 0 }, restitution: 0.4, kind: "bounce" } as unknown as IAutoMovieShotPhysicsAdvice["proposal"];
const other = { kind: "bounce", restitution: 0.2, normal: { x: 0, y: 1, z: 0 } } as unknown as IAutoMovieShotPhysicsAdvice["proposal"];

function advice(over: Record<string, unknown>): IAutoMovieShotPhysicsAdvice {
  return { id: "a", proposal, decision: null, selected: null, rationale: null, ...over } as IAutoMovieShotPhysicsAdvice;
}

describe("validateShotPhysicsAdvice", (): void => {
  test("admits pending, accepted, modified and rejected items in their own forms", (): void => {
    assert.deepEqual(
      validateShotPhysicsAdvice([
        advice({}),
        advice({ id: "b", decision: "accepted", selected: reordered, rationale: "fits" }),
        advice({ id: "c", decision: "modified", selected: other, rationale: "softer" }),
        advice({ id: "d", decision: "rejected", rationale: "staged" }),
      ]),
      [],
    );
  });

  test("refuses an accepted change, a modified copy, a blank rationale and a pending selection", (): void => {
    const paths: string[] = validateShotPhysicsAdvice([
      advice({ decision: "accepted", selected: other, rationale: "fits" }),
      advice({ id: "b", decision: "modified", selected: reordered, rationale: "same" }),
      advice({ id: "c", decision: "rejected", rationale: "  " }),
      advice({ id: "d", selected: proposal }),
    ]).map((d) => d.path);
    assert.deepEqual(paths, ["$runtime.advice[0]", "$runtime.advice[1]", "$runtime.advice[2]", "$runtime.advice[3]"]);
  });

  test("refuses a repeated id at the later item, naming the first", (): void => {
    const [duplicate] = validateShotPhysicsAdvice([advice({}), advice({})]);
    assert.equal(duplicate!.path, "$runtime.advice[1].id");
    assert.equal(duplicate!.reason, 'Physics-advice id "a" duplicates $runtime.advice[0].id.');
  });
});
