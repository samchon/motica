import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieTransform } from "@automovie/interface";
import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { planArchetypeTrajectoryLegs } from "../trajectory/planArchetypeTrajectoryLegs";
import type { IQuadrupedHoofTrackStance } from "./IQuadrupedHoofTrackStance";
import type { IQuadrupedStridePlanPreparedStride } from "./IQuadrupedStridePlanPreparedStride";
import { stancesQuadrupedHoofTrack } from "./stancesQuadrupedHoofTrack";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

// 12 m straight at an even 3 m/s; one stride is one second.
const PLAN: AutoMovieArchetypeTrajectory.IPlan = requireArchetypeFixture(planArchetypeTrajectoryLegs("horse", {
  start: { x: 0, z: 0, heading: 0 },
  legs: [{ kind: "straight", length: 12 }],
  cruise: 3,
  startSpeed: 3,
  endSpeed: 3,
}));

const TIMING: AutoMovieArchetypeQuadrupedGait.ITiming = { stride: 3, deviation: 0, duty: 0.5, hindDuty: 0.25 };

function stride(reinBack: boolean): IQuadrupedStridePlanPreparedStride {
  return {
    gait: "walk",
    lead: "left",
    timing: (): AutoMovieArchetypeQuadrupedGait.ITiming => TIMING,
    ...(reinBack ? { reinBack: true } : {}),
  };
}

function seconds(phase: number): number {
  return phase;
}

describe("stancesQuadrupedHoofTrack", (): void => {
  test("reads a fore and a hind stance by their own duties along the trajectory", (): void => {
    const stance = stancesQuadrupedHoofTrack(PLAN, seconds);
    for (const [fore, duty] of [[true, 0.5], [false, 0.25]] as const) {
      const read: IQuadrupedHoofTrackStance = stance(1, stride(false), fore);
      assert.equal(read.duty, duty);
      assert.equal(read.touchdown, 1);
      assert.equal(read.release, 1 + duty);
      assert.deepEqual(read.landed, PLAN.at(1));
      assert.ok(Math.abs(read.travel - 3 * duty) < 1e-9, String(read.travel));
      assert.equal(read.lifted, undefined);
    }
  });

  test("holds a rein-back stance for at least half the stride", (): void => {
    assert.equal(stancesQuadrupedHoofTrack(PLAN, seconds)(1, stride(true), false).duty, 0.5);
  });

  test("runs on past the trajectory's end", (): void => {
    const read: IQuadrupedHoofTrackStance = stancesQuadrupedHoofTrack(PLAN, seconds)(5, stride(false), true);
    assert.ok(Math.abs(read.travel - 1.5) < 1e-9, String(read.travel));
  });

  test("places the body at landing and release and carries a crossing", (): void => {
    const body = (state: AutoMovieArchetypeTrajectory.IState, t: number, fore: boolean): IAutoMovieTransform => ({
      translation: { x: fore ? 1 : -1, y: t, z: state.distance },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    });
    const stance = stancesQuadrupedHoofTrack(PLAN, seconds, body, (start, end, travel, fore) =>
      fore ? { toward: 1, shift: (end - start) * travel } : undefined,
    );
    const fore: IQuadrupedHoofTrackStance = stance(1, stride(false), true);
    assert.deepEqual(fore.landed.placement.translation, { x: 1, y: 1, z: PLAN.at(1).distance });
    assert.deepEqual(fore.lifted?.translation, { x: 1, y: 1.5, z: PLAN.at(1.5).distance });
    assert.deepEqual(fore.across, { toward: 1, shift: 0.5 * fore.travel });
    assert.equal("across" in stance(1, stride(false), false), false);
  });
});
