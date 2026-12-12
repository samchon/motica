import { nclose, qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieResult,
  IAutoMovieModelPart,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  type AutoMovieArchetypeCanineAttention,
  AutoMovieArchetypeDog,
  AutoMovieArchetypeFrame,
  AutoMovieArchetypeHorse,
  AutoMovieArchetypeQuadruped,
  AutoMovieArchetypeQuadrupedBody,
  AutoMovieArchetypeRide,
} from "../../index";
import { layerCanineAttentionArchetype } from "./layerCanineAttentionArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

type Dog = Extract<ReturnType<typeof AutoMovieArchetypeDog.create>, IAutoMovieResult.ISuccess<unknown>>["value"];
type DogRide = AutoMovieArchetypeRide.IRide<
  AutoMovieArchetypeDog.Affordance,
  AutoMovieArchetypeQuadrupedBody.Dimension
>;
type DogSample = ReturnType<DogRide["at"]>;
type Cue = AutoMovieArchetypeCanineAttention.IAttend;

const PET = { mass: 22, cohort: "pet", tempo: 0 } as const;
const TURN: Cue = {
  from: 1,
  to: 2.5,
  ease: 0.3,
  target: { kind: "point", point: { x: 3, y: 0.5, z: 1.2 } },
};
const HELD: number = 1.75;

describe("layerCanineAttentionArchetype", (): void => {
  test("returns the input ride for an empty cue list", (): void => {
    const dog: Dog = requireArchetypeFixture(AutoMovieArchetypeDog.create(PET, 43));
    const base: DogRide = walk(dog);
    assert.equal(requireArchetypeFixture(layerCanineAttentionArchetype(dog, base, [])), base);
  });

  test("marks held turns in order and keeps base travel and planted paw frames", (): void => {
    const dog: Dog = requireArchetypeFixture(AutoMovieArchetypeDog.create(PET, 43));
    const base: DogRide = walk(dog);
    const requested: number[] = [];
    const earlier: Cue = {
      from: 0.25,
      to: 1,
      ease: 0.25,
      target: {
        kind: "track",
        at: (seconds: number): IAutoMovieVector3 => {
          requested.push(seconds);
          return { x: -3, y: 0.5, z: seconds };
        },
      },
    };
    const turned: DogRide = requireArchetypeFixture(layerCanineAttentionArchetype(dog, base, [
      TURN,
      earlier,
    ]));
    const ordinary: DogSample = base.at(HELD);
    const looking: DogSample = turned.at(HELD);
    assert.ok(
      !qclose(
        partWorld(looking, "head").rotation,
        partWorld(ordinary, "head").rotation,
        1e-4,
      ),
    );
    assertFrameClose(partWorld(looking, "trunk"), partWorld(ordinary, "trunk"));
    assert.ok(
      vclose(looking.placement.translation, ordinary.placement.translation),
    );

    const marks: readonly AutoMovieArchetypeRide.IRideInstant[] =
      turned.instants.filter(attentionMark);
    assert.deepEqual(
      marks.map(({ label }) => label),
      ["attendOn", "attendOff", "attendOn", "attendOff"],
    );
    for (const [index, time] of [0.5, 0.75, 1.3, 2.2].entries()) {
      const mark: AutoMovieArchetypeRide.IRideInstant | undefined =
        marks[index];
      assert.ok(mark !== undefined, `mark ${index} is laid`);
      assert.ok(nclose(mark.time, time));
    }
    assert.deepEqual(
      turned.instants.filter((instant) => !attentionMark(instant)),
      base.instants,
    );

    const plant: AutoMovieArchetypeRide.IRideInstant | undefined =
      base.instants.find(({ label, time }): boolean =>
        label === "leftForeOn" && time > TURN.from && time < TURN.to,
      );
    assert.ok(plant, "left fore footfall during the later turn");
    const paw: AutoMovieArchetypeQuadrupedBody.Bone =
      AutoMovieArchetypeQuadrupedBody.BONES.leftFore[3];
    const planted: DogSample = turned.at(plant.time);
    assert.ok(
      !planted.archetype.affordances.some(({ id }): boolean => id === "lead"),
    );
    const support: IAutoMovieTransform = partWorld(base.at(plant.time), paw);
    assertFrameClose(partWorld(planted, paw), support);

    const early: IAutoMovieTransform = partWorld(turned.at(0.625), "head");
    for (const seconds of [TURN.to, TURN.from, earlier.from])
      assertFrameClose(
        partWorld(turned.at(seconds), "head"),
        partWorld(base.at(seconds), "head"),
      );
    turned.at(0.5);
    assertFrameClose(partWorld(turned.at(0.625), "head"), early);
    assertFrameClose(partWorld(turned.at(plant.time), paw), support);
    assert.deepEqual(requested, [0.625, 0.5, 0.625]);
  });

  test("refuses a different species, overlapping cues and an ease beyond half a cue", (): void => {
    const horse: Extract<ReturnType<typeof AutoMovieArchetypeHorse.create>, IAutoMovieResult.ISuccess<unknown>>["value"] =
      requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }));
    const approach = readArchetypeOperation(AutoMovieArchetypeRide.along(horse, {
      start: { x: 0, z: 0, heading: 0 },
      startSpeed: 1,
      cruise: 1,
      endSpeed: 1,
      legs: [{ kind: "straight", length: 2 }],
    }));
    assertArchetypeRefused(layerCanineAttentionArchetype(horse, approach, [TURN]), { axis: "animal" });

    const dog: Dog = requireArchetypeFixture(AutoMovieArchetypeDog.create(PET, 43));
    const base: DogRide = walk(dog);
    for (const cues of [
      [TURN, { ...TURN, from: 2, to: 3 }],
      [{ ...TURN, ease: 1 }],
    ])
      assertArchetypeRefused(layerCanineAttentionArchetype(dog, base, cues), { axis: "cues" });
  });

  test("carries the lead grasp with its rod through a held turn and restores it at release", (): void => {
    const dog: Dog = requireArchetypeFixture(AutoMovieArchetypeDog.create(
      {
        ...PET,
        collar: {
          width: 0.02,
          thickness: 0.003,
          leadLength: 0.6,
          leadRadius: 0.004,
        },
      },
      43,
    ));
    const base: DogRide = walk(dog);
    const attention: DogRide = requireArchetypeFixture(layerCanineAttentionArchetype(dog, base, [TURN]));
    const original: IAutoMovieTransform = base.frame("lead", HELD);
    const turned: IAutoMovieTransform = attention.frame("lead", HELD);
    const ordinaryRod: IAutoMovieTransform = partWorld(base.at(HELD), "lead");
    const turnedRod: IAutoMovieTransform = partWorld(attention.at(HELD), "lead");

    assert.ok(!vclose(turned.translation, original.translation, 0.1));
    assert.ok(vclose(turned.translation, turnedRod.translation, 1e-12));
    assert.ok(
      qclose(
        AutoMovieEngineQuaternion.multiply(
          AutoMovieEngineQuaternion.inverse(turnedRod.rotation),
          turned.rotation,
        ),
        AutoMovieEngineQuaternion.multiply(
          AutoMovieEngineQuaternion.inverse(ordinaryRod.rotation),
          original.rotation,
        ),
      ),
    );
    assert.deepEqual(attention.frame("lead", TURN.to), base.frame("lead", TURN.to));
    assert.deepEqual(attention.frame("lead", HELD), turned);
  });

  function walk(dog: Dog): DogRide {
    return readArchetypeOperation(AutoMovieArchetypeQuadruped.ride(dog, {
      start: { x: 0, z: 0, heading: 0 },
      startSpeed: 0.8,
      cruise: 0.8,
      endSpeed: 0.8,
      legs: [{ kind: "straight", length: 3, gait: "walk" }],
    }));
  }

  function attentionMark({ label }: AutoMovieArchetypeRide.IRideInstant): boolean {
    return label === "attendOn" || label === "attendOff";
  }

  function partWorld(
    sample: AutoMovieArchetypeRide.IPose<string, string>,
    id: string,
  ): IAutoMovieTransform {
    const part: IAutoMovieModelPart | undefined = sample.archetype.parts.find(
      (candidate: IAutoMovieModelPart): boolean => candidate.id === id,
    );
    assert.ok(part?.transform, id);
    return AutoMovieArchetypeFrame.compose(sample.placement, part.transform);
  }
});

function assertFrameClose(
  first: IAutoMovieTransform,
  second: IAutoMovieTransform,
): void {
  assert.ok(vclose(first.translation, second.translation), "frame translation");
  assert.ok(qclose(first.rotation, second.rotation), "frame rotation");
  assert.ok(vclose(first.scale, second.scale), "frame scale");
}
