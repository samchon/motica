import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineMotionSampling } from "@automovie/engine";
import type {
  IAutoMovieModelPart,
  IAutoMovieTransform,
} from "@automovie/interface";

import type { AutoMovieArchetypeEquineStanceCue } from "../../animals/AutoMovieArchetypeEquineStanceCue";
import type { AutoMovieArchetypeEquine } from "../../animals/AutoMovieArchetypeEquine";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { afterEquineStanceArchetype } from "./afterEquineStanceArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const HORSE: AutoMovieArchetype<
  AutoMovieArchetypeEquine.Affordance,
  AutoMovieArchetypeEquine.Dimension
> = requireArchetypeFixture(AutoMovieArchetypeHorse.create({}, 1));
type Ride = AutoMovieArchetypeRide.IRide<
  AutoMovieArchetypeEquine.Affordance,
  AutoMovieArchetypeEquine.Dimension
>;

/** A 4 m walk from rest to rest. */
const RIDE: Ride = readArchetypeOperation(AutoMovieArchetypeQuadruped.ride(HORSE, {
  start: { x: 0, z: 0, heading: 0 },
  legs: [{ kind: "straight", length: 4 }],
  cruise: 1,
  acceleration: 1,
  deceleration: 1,
}));
const HALT: number = RIDE.duration;

const HOOF: AutoMovieArchetypeEquineStanceCue.IHoof = {
  kind: "hoof",
  limb: "leftFore",
  from: HALT + 1,
  entry: 1,
  hold: 0.5,
  exit: 2,
};

function trunk<Id extends string, D extends string>(
  sample: AutoMovieArchetypeRide.ISample<Id, D>,
): IAutoMovieTransform | null {
  const part: IAutoMovieModelPart | undefined = sample.archetype.parts.find(
    (candidate: IAutoMovieModelPart): boolean => candidate.id === "trunk",
  );
  if (part === undefined) throw new Error("the horse has a trunk");
  return part.transform;
}

describe("afterEquineStanceArchetype", (): void => {
  const after: Ride = requireArchetypeFixture(afterEquineStanceArchetype(HORSE, RIDE, [HOOF]));

  test("stands as the ride halted until the response begins", (): void => {
    for (const t of [HALT / 2, HALT, HALT + 0.5])
      assert.deepEqual(trunk(after.at(t)), trunk(RIDE.at(t)));
  });

  test("times the response's phases and its hoof's lift and landing", (): void => {
    const time: number =
      AutoMovieEngineMotionSampling.prepareMinimumJerkTime()(0.35);
    const settle: number = HALT + 2.5;
    assert.equal(after.duration, HALT + 4.5);
    const instants: readonly [string, number][] = after.instants
      .filter((instant: AutoMovieArchetypeRide.IRideInstant): boolean =>
        instant.time > HALT,
      )
      .map(
        (instant: AutoMovieArchetypeRide.IRideInstant): [string, number] => [
          instant.label,
          instant.time,
        ],
      );
    assert.deepEqual(instants, [
      ["hoof:entry", HALT + 1],
      ["leftForeOff", HALT + 1 + time],
      ["hoof:hold", HALT + 2],
      ["hoof:settle", settle],
      ["leftForeOn", settle + (1 - time) * 2],
      ["hoof:end", HALT + 4.5],
    ]);
  });

  test("enters from and returns to the halted stance without a jump", (): void => {
    for (const t of [HALT + 1, HALT + 4.5]) {
      const before: IAutoMovieTransform | null = trunk(after.at(t - 1e-6));
      const at: IAutoMovieTransform | null = trunk(after.at(t));
      if (before === null || at === null)
        return assert.fail("the trunk is placed");
      assert.ok(
        Math.hypot(
          before.translation.x - at.translation.x,
          before.translation.y - at.translation.y,
          before.translation.z - at.translation.z,
        ) < 1e-5,
        `the trunk jumps at ${t}`,
      );
    }
  });

  test("refuses overlapping, moving or out-of-range responses", (): void => {
    const overlap = afterEquineStanceArchetype(HORSE, RIDE, [HOOF, { ...HOOF, from: HALT + 2 }]);
    assertArchetypeRefused(overlap, { axis: "phases" });
    assert.deepEqual(overlap.value.instants, after.instants);
    assert.equal(overlap.value.duration, after.duration);
    const moving = afterEquineStanceArchetype(HORSE, RIDE, [{ ...HOOF, from: HALT / 2 }]);
    assertArchetypeRefused(moving, { axis: "from" });
    assert.equal(moving.value, RIDE);
    assertArchetypeRefused(
      afterEquineStanceArchetype(HORSE, RIDE, [
          { kind: "crowHops", count: 1.5, pitch: 10, from: HALT + 1, entry: 1, hold: 0, exit: 1 },
        ]),
      { axis: "count" },
    );
    assertArchetypeRefused(
      afterEquineStanceArchetype(HORSE, RIDE, [
          { kind: "rear", pitch: 90, from: HALT + 1, entry: 1, hold: 0, exit: 1 },
        ]),
      { axis: "pitch" },
    );
  });
});
