import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieTransform } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { speciesQuadrupedArchetype } from "../quadruped-anatomy/speciesQuadrupedArchetype";
import type { IQuadrupedStridePlanPlan } from "../quadruped-gait/IQuadrupedStridePlanPlan";
import type { IQuadrupedStridePlanStride } from "../quadruped-gait/IQuadrupedStridePlanStride";
import { buildQuadrupedStridePlan } from "../quadruped-gait/buildQuadrupedStridePlan";
import { createQuadrupedRideClock } from "../quadruped-placement/createQuadrupedRideClock";
import { trialEquineFlight } from "./trialEquineFlight";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";

describe("trialEquineFlight", (): void => {
  test("samples the posed archetype parts, convex cells and placement at each second", (): void => {
    const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 11));
    const species = speciesQuadrupedArchetype(horse);
    const trajectory = {
      start: { x: 0, z: 0, heading: 0 },
      startSpeed: 6,
      cruise: 6,
      endSpeed: 6,
      acceleration: 2,
      deceleration: 2,
      legs: [{ kind: "straight" as const, length: 12 }],
    };
    const plan = readArchetypeOperation(AutoMovieArchetypeTrajectory.plan("horse", trajectory));
    const tempo = horse.dimensions.tempo;
    const withersHeight = horse.dimensions.withersHeight;
    assert.ok(tempo !== undefined && withersHeight !== undefined);
    const clock = createQuadrupedRideClock(
      species,
      trajectory,
      plan,
      tempo,
      withersHeight,
    );
    const canter: IQuadrupedStridePlanStride = { gait: "canter", lead: "left" };
    const strides: IQuadrupedStridePlanPlan = requireArchetypeFixture(buildQuadrupedStridePlan(
      species,
      clock,
      (): IQuadrupedStridePlanStride => canter,
      canter,
    ));
    const centre = AutoMovieEngineVector3.create(0, 1.1, 0);
    const seen: number[] = [];
    const trial = trialEquineFlight(
      strides,
      clock,
      (state, seconds) => {
        seen.push(seconds);
        const placement: IAutoMovieTransform = {
          translation: {
            x: state.placement.translation.x,
            y: 0,
            z: state.placement.translation.z,
          },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
          scale: { x: 1, y: 1, z: 1 },
        };
        return { archetype: horse, placement };
      },
      plan,
      centre,
    );
    assert.equal(trial.strides, strides);
    assert.equal(trial.clock, clock);
    assert.deepEqual(trial.centre, centre);
    const sample = trial.sample(1);
    assert.deepEqual(seen, [1]);
    assert.equal(sample.parts, horse.parts);
    assert.equal(sample.cells, horse.convexCells);
    assert.ok(Math.abs(sample.placement.translation.z - 6) <= 1e-12);
  });
});
