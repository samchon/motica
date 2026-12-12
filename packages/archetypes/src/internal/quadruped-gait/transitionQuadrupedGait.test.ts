import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieGaitTable } from "@automovie/interface";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { requireArchetypeFinding } from "../test/archetypes/requireArchetypeFinding";
import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import { transitionQuadrupedGait } from "./transitionQuadrupedGait";

const SLOWER: AutoMovieArchetypeQuadrupedGait.IGait = {
  rows: [
    { speed: 1, stride: 1, deviation: 0, stance: 0.6 },
    { speed: 2, stride: 1, deviation: 0, stance: 0.6 },
  ],
  phases: { leftFore: 0, rightFore: 0.5, leftHind: 0.75, rightHind: 0.25 },
  bob: 0,
  nod: { range: 0, timing: "support" },
  fold: { fore: 0, hind: 0 },
  lift: { fore: 0, hind: 0 },
};

function rows(...speeds: number[]): IAutoMovieGaitTable.IRow[] {
  return speeds.map(
    (speed: number): IAutoMovieGaitTable.IRow => ({ speed, stride: 1, deviation: 0, stance: 0.4 }),
  );
}

describe("transitionQuadrupedGait", (): void => {
  test("leaves the slowest gait without a rule", (): void => {
    assert.equal(requireArchetypeFixture(transitionQuadrupedGait(undefined, undefined, rows(1), "a")), undefined);
  });

  test("copies each closed rule kind", (): void => {
    for (const rule of [
      { type: "speed", speed: 1.75 },
      { type: "froude", froude: 0.5 },
      { type: "mass", speed: 2, mass: 400, exponent: -0.25 },
    ] as const) {
      const copied: IAutoMovieGaitTable.IChange | undefined =
        requireArchetypeFixture(transitionQuadrupedGait(rule, SLOWER, rows(1.5, 3), "a"));
      assert.deepEqual(copied, rule);
      assert.notEqual(copied, rule);
    }
    assert.deepEqual(
      requireArchetypeFixture(transitionQuadrupedGait({ type: "overlap" }, SLOWER, rows(2, 3), "a")),
      { type: "overlap" },
    );
  });

  test("refuses each malformed transition on its axis", (): void => {
    for (const [label, rule, previous, faster, axis] of [
      ["a rule on the slowest gait", { type: "overlap" }, undefined, rows(1), "a.change"],
      ["a minimum speed out of order", { type: "overlap" }, SLOWER, rows(1, 3), "a.rows"],
      ["no rule on a faster gait", undefined, SLOWER, rows(1.5), "a.change"],
      ["a zero speed boundary", { type: "speed", speed: 0 }, SLOWER, rows(1.5), "a.change.speed"],
      ["a zero Froude number", { type: "froude", froude: 0 }, SLOWER, rows(1.5), "a.change.froude"],
      ["a zero reference mass", { type: "mass", speed: 1, mass: 0, exponent: 0 }, SLOWER, rows(1.5), "a.change.mass"],
      ["disjoint overlapping ranges", { type: "overlap" }, SLOWER, rows(2.5, 3), "a.change"],
    ] as const) {
      const declined: ReturnType<typeof transitionQuadrupedGait> =
        transitionQuadrupedGait(rule, previous, faster, "a");
      assert.equal(declined.value, null, label);
      assert.equal(requireArchetypeFinding(declined).axis, axis, label);
    }
  });
});
