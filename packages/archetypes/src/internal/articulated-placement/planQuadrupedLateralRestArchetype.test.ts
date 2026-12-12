import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieArchetypeDog } from "../../animals/AutoMovieArchetypeDog";
import { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedLateralRestPlan } from "../../animals/AutoMovieArchetypeQuadrupedLateralRestPlan";
import type { AutoMovieArchetypeQuadrupedRestPlan } from "../../animals/AutoMovieArchetypeQuadrupedRestPlan";
import { planQuadrupedLateralRestArchetype } from "./planQuadrupedLateralRestArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { ofQuadrupedCarriage } from "../quadruped-placement/ofQuadrupedCarriage";

const DOG: Extract<ReturnType<typeof AutoMovieArchetypeDog.create>, IAutoMovieResult.ISuccess<unknown>>["value"] = requireArchetypeFixture(AutoMovieArchetypeDog.create({ ...AutoMovieArchetypeDog.REFERENCE, cohort: "pet", tempo: 0 }));
const REST: AutoMovieArchetypeQuadrupedRestPlan.IParams = {
  floorY: 0,
  loweringSeconds: 2,
  restingSeconds: 1,
  risingSeconds: 2,
  restPitch: 0,
  windows: {
    body: { startShare: 0, endShare: 1 },
    fore: { startShare: 0, endShare: 1 },
    hind: { startShare: 0, endShare: 1 },
  },
  folded: {
    fore: { thirdDegrees: -120, fourthDegrees: -50, support: "projected" },
    hind: { thirdDegrees: -95, fourthDegrees: 80, support: "projected" },
  },
  ...ofQuadrupedCarriage(DOG, AutoMovieArchetypeQuadruped.species(DOG)),
};
const LATERAL: AutoMovieArchetypeQuadrupedLateralRestPlan.IParams = {
  side: "left",
  turnSeconds: 1,
  holdSeconds: 2,
  offset: 0,
  rollDegrees: 90,
  tuckDegrees: 30,
};

test("refuses an invalid roll parameter and keeps the admitted sternal rest", (): void => {
  for (const [name, change] of [
    ["instant turn", { turnSeconds: 0 }],
    ["negative hold", { holdSeconds: -1 }],
    ["negative offset", { offset: -0.01 }],
    ["no roll", { rollDegrees: 0 }],
    ["roll past the back", { rollDegrees: 180.5 }],
    ["negative tuck", { tuckDegrees: -1 }],
    ["tuck to the body", { tuckDegrees: 90 }],
  ] satisfies [string, Partial<AutoMovieArchetypeQuadrupedLateralRestPlan.IParams>][])
  {
    const result = planQuadrupedLateralRestArchetype(DOG, REST, { ...LATERAL, ...change });
    assert.ok(!result.success, name);
    assert.deepEqual(result.errors.map((error) => error.path), Object.keys(change).map((axis) => `$input.${axis}`), name);
    assert.ok(result.value !== null, name);
    assert.equal(result.value.sample(result.value.events.bellyOn).kind, "sternal");
    assert.equal("lateralOn" in result.value.events, false);
  }
});

test("reports the independent sternal and lateral input refusals together", (): void => {
  const result = planQuadrupedLateralRestArchetype(DOG, { ...REST, loweringSeconds: 0 }, { ...LATERAL, turnSeconds: 0 });
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.deepEqual(result.errors.map((error) => error.path), ["$input.loweringSeconds", "$input.turnSeconds"]);
});

test("admits the domain's closed ends: a zero hold and offset, a half-turn roll and no tuck", (): void => {
  // Each boundary passes the domain check, so any refusal names the support instead.
  for (const change of [{ holdSeconds: 0 }, { offset: 0 }, { rollDegrees: 180 }, { tuckDegrees: 0 }])
  {
    const result = planQuadrupedLateralRestArchetype(DOG, REST, { ...LATERAL, ...change });
    if (!result.success) assert.ok(result.errors.every((error) => error.kind === "articulation"));
  }
});
