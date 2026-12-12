import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { rideQuadruped } from "../quadruped-placement/rideQuadruped";
import { landingEquineSpanishWalk } from "./landingEquineSpanishWalk";
import { prepareLandingsEquineSpanishWalk } from "./prepareLandingsEquineSpanishWalk";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("prepareLandingsEquineSpanishWalk", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 53));
  const ride = requireArchetypeFixture(rideQuadruped(horse, {
    start: { x: 0, z: 0, heading: 0 },
    startSpeed: 0,
    cruise: 1.5,
    endSpeed: 0,
    acceleration: 1,
    deceleration: 1,
    startFromStanding: true,
    legs: [{ kind: "straight", length: 6 }],
  }));
  const limbs = prepareLandingsEquineSpanishWalk(ride);

  test("reads both fores, each with its bones", (): void => {
    assert.equal(limbs.length, 2);
    assert.deepEqual(limbs[0]?.bones, AutoMovieArchetypeQuadrupedBody.BONES.leftFore);
    assert.deepEqual(limbs[1]?.bones, AutoMovieArchetypeQuadrupedBody.BONES.rightFore);
  });

  test("keeps each landing's footprint read from the ride at its instant", (): void => {
    for (const [place, limb] of limbs.entries()) {
      const name: "leftFore" | "rightFore" = place === 0 ? "leftFore" : "rightFore";
      const times: number[] = ride.instants.filter((instant): boolean => instant.label === `${name}On`).map((instant): number => instant.time);
      assert.ok(times.length > 1, name);
      assert.equal(limb.landings.length, times.length, name);
      const hoof = AutoMovieArchetypeQuadrupedBody.BONES[name][3];
      for (const [index, time] of times.entries()) {
        const sample = ride.at(time);
        assert.equal(limb.landings[index], landingEquineSpanishWalk(sample.archetype.parts, sample.placement, hoof), `${name} ${index}`);
      }
      // The search finds the first landing after a time.
      const first: number | undefined = times[0];
      assert.ok(first !== undefined);
      assert.equal(limb.after(first - 1e-6), 0, name);
    }
  });
});
