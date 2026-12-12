import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeDog } from "../../animals/AutoMovieArchetypeDog";
import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedRestPlan } from "../../animals/AutoMovieArchetypeQuadrupedRestPlan";
import { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import { ofQuadrupedCarriage } from "../quadruped-placement/ofQuadrupedCarriage";
import { QUADRUPED_SKELETON_INDEX } from "./QUADRUPED_SKELETON_INDEX";
import { planQuadrupedRestArchetype } from "./planQuadrupedRestArchetype";
import { speciesQuadrupedArchetype } from "./speciesQuadrupedArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("planQuadrupedRestArchetype", (): void => {
  const dog = requireArchetypeFixture(AutoMovieArchetypeDog.create({ ...AutoMovieArchetypeDog.REFERENCE, cohort: "pet", tempo: 0 }));
  const carriers = ofQuadrupedCarriage(dog, speciesQuadrupedArchetype(dog));
  const params: AutoMovieArchetypeQuadrupedRestPlan.IParams = {
    ...carriers,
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
  };

  test("reports the missing animal record before fitting limbs", (): void => {
    const cart: NonNullable<ReturnType<typeof AutoMovieArchetypeCart.create>["value"]> =
      requireArchetypeFixture(AutoMovieArchetypeCart.create({ kind: "carriage" }, 33));
    const plan: ReturnType<typeof planQuadrupedRestArchetype<AutoMovieArchetypeCart.Affordance, AutoMovieArchetypeCart.Dimension>> =
      planQuadrupedRestArchetype(cart, params);
    assert.ok(!plan.success);
    assert.equal(plan.value, null);
    assert.equal(plan.errors.length, 1);
    assert.equal(plan.errors[0]?.path, "$input.animal");
    assert.equal(plan.errors[0]?.value, cart.archetype);
    assert.equal(plan.errors[0]?.kind, "parameter");
  });

  test("lowers, rests and rises over the stated seconds", (): void => {
    const clip = requireArchetypeFixture(planQuadrupedRestArchetype(dog, params));
    assert.equal(clip.duration, 5);
    assert.deepEqual(clip.events, { bellyOn: 2, riseStart: 3, bellyOff: 3, standing: 5 });
  });

  test("times the belly's contact by the body's window", (): void => {
    const clip = requireArchetypeFixture(planQuadrupedRestArchetype(dog, {
      ...params,
      windows: { ...params.windows, body: { startShare: 0.25, endShare: 0.75 } },
    }));
    // The belly lands once the body's lowering passes its window's start: 2 × (1 − 0.25).
    assert.equal(clip.events.bellyOn, 1.5);
    assert.equal(clip.events.bellyOff, 3.5);
    // The limbs' full windows still finish at the clip's end.
    assert.equal(clip.events.standing, 5);
  });

  test("names each phase, rests on the belly and keeps every part on or above the floor", (): void => {
    const clip = requireArchetypeFixture(planQuadrupedRestArchetype(dog, params));
    assert.equal(clip.sample(0.5).phase, "lowering");
    const rest = clip.sample(2.5);
    assert.equal(rest.phase, "resting");
    assert.equal(rest.kind, "sternal");
    assert.equal(rest.bellySupported, true);
    assert.deepEqual([...clip.sample(2.1).feet], [...rest.feet]);
    assert.equal(clip.sample(4).phase, "rising");
    assert.equal(clip.sample(5).phase, "standing");
    for (const t of [0, 1, 2.5, 4, 5]) {
      const sample = clip.sample(t);
      assert.ok(sample.floorClearance >= -1e-9, `t = ${t}`);
      for (const foot of sample.feet.values()) assert.ok(foot.y >= 0, `t = ${t}`);
    }
  });

  test("stands at the source's height at both ends and lowest while resting", (): void => {
    const clip = requireArchetypeFixture(planQuadrupedRestArchetype(dog, params));
    const start: number = clip.sample(0).root.translation.y;
    const rest: number = clip.sample(2.5).root.translation.y;
    const end: number = clip.sample(5).root.translation.y;
    assert.ok(Math.abs(start - end) <= 1e-12);
    assert.ok(rest < start);
  });

  test("keeps the tail's carriage where the floor does not reach it", (): void => {
    const rest = requireArchetypeFixture(planQuadrupedRestArchetype(dog, params)).sample(2.5);
    // A level rest carries the dog's level tail at the dock's height, clear of the floor: no caudal joint turns.
    for (const bone of AutoMovieArchetypeQuadrupedBody.TAIL) {
      assert.equal(rest.joints[QUADRUPED_SKELETON_INDEX[bone]], undefined, bone);
      const source = dog.parts.find((part): boolean => part.id === bone)!.transform!.rotation;
      const posed = rest.animal.parts.find((part): boolean => part.id === bone)!.transform!.rotation;
      for (const axis of ["x", "y", "z", "w"] as const) assert.ok(Math.abs(posed[axis] - source[axis]) <= 1e-12, `${bone}.${axis}`);
    }
  });

  test("refuses times, pitches and windows out of range", (): void => {
    const result = planQuadrupedRestArchetype(dog, {
      ...params,
      loweringSeconds: 0,
      risingSeconds: -1,
      restingSeconds: -1,
      restPitch: 90,
      windows: { ...params.windows, fore: { startShare: 0.6, endShare: 0.6 } },
    });
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.deepEqual(result.errors.map((error) => error.path), [
      "$input.loweringSeconds", "$input.restingSeconds", "$input.risingSeconds", "$input.restPitch", "$input.windows.fore",
    ]);
    const clip = requireArchetypeFixture(planQuadrupedRestArchetype(dog, params));
    assert.throws((): unknown => clip.sample(-0.1), RangeError);
    assert.throws((): unknown => clip.sample(5.1), RangeError);
  });

  test("refuses at the plan a fold whose resting pose its joints cannot take", (): void => {
    // A cannon folded up behind the forearm, its paw turned back down, bends the digit about 170 degrees.
    const result = planQuadrupedRestArchetype(dog, {
      ...params, folded: { ...params.folded, fore: { thirdDegrees: -170, fourthDegrees: 0 } },
    });
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]?.axis, "folded");
  });
});
