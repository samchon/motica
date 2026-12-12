import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import { ofQuadrupedGaitArchetype } from "../quadruped-gait/ofQuadrupedGaitArchetype";
import { prepareNodQuadrupedMotionArchetype } from "./prepareNodQuadrupedMotionArchetype";
import { speciesQuadrupedArchetype } from "./speciesQuadrupedArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("prepareNodQuadrupedMotionArchetype", (): void => {
  const species = speciesQuadrupedArchetype(requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 3)));
  const phases: number[] = Array.from({ length: 401 }, (_: unknown, k: number): number => k / 400);

  test("nods within half the gait's range and reaches it", (): void => {
    const strides: AutoMovieArchetypeQuadrupedGait.IStride[] = [
      { gait: "walk", lead: "left" },
      { gait: "canter", lead: "right" },
    ];
    for (const stride of strides) {
      const gait: AutoMovieArchetypeQuadrupedGait.IGait = ofQuadrupedGaitArchetype(species, stride.gait);
      const half: number = gait.nod.range / 2;
      const nod: (phase: number) => number = prepareNodQuadrupedMotionArchetype(species, stride, 0.6, gait);
      const peak: number = Math.max(...phases.map((phase: number): number => Math.abs(nod(phase))));
      assert.ok(peak <= half + 1e-12, stride.gait);
      assert.ok(peak >= half * 0.99, stride.gait);
    }
  });

  test("peaks a support-timed nod nose-up by half its range at the lead fore's lift-off", (): void => {
    // A 20 degree support nod with the walk's 0.62 s fore stance in a 1.11 s stride.
    const walk: AutoMovieArchetypeQuadrupedGait.IGait = ofQuadrupedGaitArchetype(species, "walk");
    const supported: AutoMovieArchetypeQuadrupedGait.IGait = { ...walk, nod: { range: 20, timing: "support" } };
    const duty: number = 0.62 / 1.11;
    const nod: (phase: number) => number = prepareNodQuadrupedMotionArchetype(species, { gait: "walk", lead: "left" }, duty, supported);
    assert.ok(Math.abs(nod(duty) - -10) <= 32 * Number.EPSILON, `${nod(duty)}`);
  });

  test("repeats every stride", (): void => {
    const gait: AutoMovieArchetypeQuadrupedGait.IGait = ofQuadrupedGaitArchetype(species, "walk");
    const nod: (phase: number) => number = prepareNodQuadrupedMotionArchetype(species, { gait: "walk", lead: "left" }, 0.6, gait);
    for (const phase of [0, 0.2, 0.55, 0.9]) assert.ok(Math.abs(nod(phase) - nod(phase + 1)) <= 1e-9, `${phase}`);
  });
});
