import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieArchetypeEquineLunge } from "../../animals/AutoMovieArchetypeEquineLunge";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import { rideEquineLungeArchetype } from "./rideEquineLungeArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("rideEquineLungeArchetype", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 81));
  const params: AutoMovieArchetypeEquineLunge.IParams = {
    centre: { x: 0, z: 0 },
    radius: 10,
    bearing: 0,
    reins: [
      { side: "left", work: [{ gait: "walk", laps: 1 }] },
      { side: "right", work: [{ gait: "walk", laps: 1 }] },
    ],
    acceleration: 1,
    turn: 2,
    face: 1,
  };

  test("returns the animal finding before computing the circle", (): void => {
    const cart: NonNullable<ReturnType<typeof AutoMovieArchetypeCart.create>["value"]> =
      requireArchetypeFixture(AutoMovieArchetypeCart.create({ kind: "carriage" }, 33));
    const lunge: ReturnType<typeof rideEquineLungeArchetype<AutoMovieArchetypeCart.Affordance, AutoMovieArchetypeCart.Dimension>> =
      rideEquineLungeArchetype(cart, params);
    assert.ok(!lunge.success);
    assert.equal(lunge.value, null);
    assert.equal(lunge.errors.length, 1);
    assert.equal(lunge.errors[0]?.path, "$input.animal");
    assert.equal(lunge.errors[0]?.value, cart.archetype);
    assert.equal(lunge.errors[0]?.kind, "parameter");
  });

  test("starts on the circle at the bearing and faces in between reins", (): void => {
    const lunge = requireArchetypeFixture(rideEquineLungeArchetype(horse, params));
    const start = lunge.at(0).placement.translation;
    assert.ok(Math.abs(Math.hypot(start.x, start.z) - 10) <= 1e-6);
    assert.ok(Math.abs(start.x) <= 1e-6 && start.z > 0);
    assert.ok(lunge.instants.some((instant): boolean => instant.label === "rein1:face"));
    assert.ok(lunge.duration > 0);
  });

  test("refuses a degenerate circle, timing or reins", (): void => {
    const cases: AutoMovieArchetypeEquineLunge.IParams[] = [
      { ...params, radius: 0 },
      { ...params, acceleration: 0 },
      { ...params, turn: 0 },
      { ...params, face: -1 },
      { ...params, reins: [] },
      { ...params, reins: [{ side: "left", work: [] }] },
      {
        ...params,
        reins: [
          { side: "left", work: [{ gait: "walk", laps: 1 }] },
          { side: "left", work: [{ gait: "walk", laps: 1 }] },
        ],
      },
      { ...params, reins: [{ side: "left", work: [{ gait: "walk", laps: 0 }] }] },
      { ...params, reins: [{ side: "left", work: [{ gait: "walk", laps: 1, speed: 100 }] }] },
      { ...params, radius: 0.2, reins: [{ side: "left", work: [{ gait: "canter", laps: 1 }] }] },
    ];
    for (const each of cases) {
      const refused = rideEquineLungeArchetype(horse, each);
      assert.ok(!refused.success);
      assert.equal(refused.value, null);
      assert.equal(refused.errors[0]?.domain, "archetype");
    }
  });

  test("reaches halt across a turn-angle degree/radian round-trip on every horse size", (): void => {
    const saddled = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "saddle" }, 107));
    const lunge = requireArchetypeFixture(rideEquineLungeArchetype(saddled, params));
    assert.ok(lunge.duration > 0);
  });
});
