import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { readQuadrupedJoints } from "../quadruped-anatomy/readQuadrupedJoints";
import { ofQuadrupedTimedRoute } from "../quadruped-gait/ofQuadrupedTimedRoute";
import { rangeQuadrupedGaitArchetype } from "../quadruped-gait/rangeQuadrupedGaitArchetype";
import { QuadrupedRecord } from "./QuadrupedRecord";
import { admitQuadrupedRideAdmission } from "./admitQuadrupedRideAdmission";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("admitQuadrupedRideAdmission", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({}, 1));
  const species = QuadrupedRecord(horse).species;
  const withers: number = horse.dimensions.withersHeight ?? Number.NaN;
  const tempo: number = horse.dimensions.tempo ?? 0;
  const rig = readQuadrupedJoints(horse);

  /** Plan the route, then read its independent gait and footing admission. */
  function admit(
    route: Partial<AutoMovieArchetypeQuadruped.IRideTrajectory>,
    gait?: AutoMovieArchetypeQuadrupedGait.Gait,
  ): ReturnType<typeof admitQuadrupedRideAdmission> {
    const { plan, trajectory } = requireArchetypeFixture(ofQuadrupedTimedRoute(
      species,
      {
        start: { x: 0, z: 0, heading: 0 },
        startSpeed: 0,
        cruise: 1.5,
        endSpeed: 0,
        acceleration: 1,
        deceleration: 1,
        legs: [{ kind: "straight", length: 20 }],
        ...route,
      },
      withers,
      gait,
    ));
    return admitQuadrupedRideAdmission(species, trajectory, plan, gait, tempo, withers, rig, horse.dimensions);
  }
  function refusedOn(result: ReturnType<typeof admitQuadrupedRideAdmission>, axis: string): void {
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.ok(result.errors.some((error) => error.axis === axis));
  }

  test("admits a walk, and a crawl below the slowest gait's floor that the walk bridges", (): void => {
    assert.equal(admit({}).success, true);
    const floor: number = rangeQuadrupedGaitArchetype(species, species.table.order[0] ?? "walk", withers).minimum;
    assert.equal(admit({ cruise: floor / 2 }).success, true);
  });

  test("refuses the backward gait named for the ride or for a leg", (): void => {
    const backward = species.table.backward;
    assert.ok(backward !== undefined);
    refusedOn(admit({}, backward), "gait");
    refusedOn(admit({ legs: [{ kind: "straight", length: 20, gait: backward }] }), "legs[0].gait");
  });

  test("refuses a cruise no declared gait covers", (): void => {
    const fastest: number = Math.max(
      ...species.table.order.map((gait): number => rangeQuadrupedGaitArchetype(species, gait, withers).maximum),
    );
    refusedOn(admit({ cruise: fastest * 2, legs: [{ kind: "straight", length: 400 }] }), "speed");
  });

  test("refuses a yield as deep as the lowest carpus or hock stands, and admits one just shallower", (): void => {
    const clear: number = Math.min(
      ...AutoMovieArchetypeQuadrupedBody.LIMBS.map(
        (limb): number => (rig.limbs[limb][2]?.y ?? Number.NaN) - (rig.limbs[limb][4]?.y ?? Number.NaN),
      ),
    );
    const footing = (depth: number): AutoMovieArchetypeQuadruped.IRideTrajectory["footing"] => ({
      planes: [
        {
          id: "arena",
          origin: { x: 0, y: 0, z: 0 },
          x: [-10, 10],
          z: [-10, 40],
          slope: { x: 0, z: 0 },
          yield: { material: "sand", depth, source: "hand value" },
        },
      ],
    });
    refusedOn(admit({ footing: footing(clear) }), "footing");
    assert.equal(admit({ footing: footing(clear * 0.99) }).success, true);
  });
});
