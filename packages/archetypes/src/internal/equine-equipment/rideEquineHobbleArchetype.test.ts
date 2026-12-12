import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetypeHobble } from "../../animals/AutoMovieArchetypeHobble";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { cuffEquineHobbleArchetype } from "./cuffEquineHobbleArchetype";
import { idsAnnularFitting } from "./idsAnnularFitting";
import { rideEquineHobbleArchetype } from "./rideEquineHobbleArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";

describe("rideEquineHobbleArchetype", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 21));
  const hobble = requireArchetypeFixture(AutoMovieArchetypeHobble.create({ cannon: 0.035, strap: 0.35 }));
  const ride = readArchetypeOperation(AutoMovieArchetypeRide.along(horse, {
    start: { x: 1, z: -2, heading: 30 },
    startSpeed: 0,
    cruise: 1,
    endSpeed: 0,
    acceleration: 1,
    deceleration: 1,
    legs: [{ kind: "straight", length: 2 }],
  }));
  const ridden = rideEquineHobbleArchetype(hobble, ride);

  test("preserves the horse ride's plan, duration and instants", (): void => {
    assert.equal(ridden.plan, ride.plan);
    assert.equal(ridden.duration, ride.duration);
    assert.equal(ridden.instants, ride.instants);
  });

  test("poses each cuff in world coordinates onto its fore cannon", (): void => {
    const leftId = idsAnnularFitting("leftCuff")[0];
    const rightId = idsAnnularFitting("rightCuff")[0];
    assert.ok(leftId !== undefined && rightId !== undefined);
    for (const t of [0, ride.duration / 2, ride.duration]) {
      const sample = ridden.at(t);
      const horseSample = ride.at(t);
      const expectedLeft = cuffEquineHobbleArchetype(horseSample, "leftFore");
      const expectedRight = cuffEquineHobbleArchetype(horseSample, "rightFore");
      const leftPart = sample.archetype.parts.find((part) => part.id === leftId);
      const rightPart = sample.archetype.parts.find((part) => part.id === rightId);
      assert.ok(leftPart?.transform !== null && leftPart?.transform !== undefined);
      assert.ok(rightPart?.transform !== null && rightPart?.transform !== undefined);
      assert.ok(AutoMovieEngineVector3.distance(leftPart.transform.translation, expectedLeft.translation) <= 1e-12);
      assert.ok(AutoMovieEngineVector3.distance(rightPart.transform.translation, expectedRight.translation) <= 1e-12);
    }
  });
});
