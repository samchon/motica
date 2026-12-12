import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetypeCamel } from "../../animals/AutoMovieArchetypeCamel";
import { AutoMovieArchetypeDeer } from "../../animals/AutoMovieArchetypeDeer";
import { AutoMovieArchetypeDog } from "../../animals/AutoMovieArchetypeDog";
import { AutoMovieArchetypeDonkey } from "../../animals/AutoMovieArchetypeDonkey";
import type { AutoMovieArchetypeEquine } from "../../animals/AutoMovieArchetypeEquine";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeMule } from "../../animals/AutoMovieArchetypeMule";
import { AutoMovieArchetypeOx } from "../../animals/AutoMovieArchetypeOx";
import { AutoMovieArchetypePony } from "../../animals/AutoMovieArchetypePony";
import { readQuadrupedJoints } from "../quadruped-anatomy/readQuadrupedJoints";
import { speciesQuadrupedArchetype } from "../quadruped-anatomy/speciesQuadrupedArchetype";
import { quadrupedAttachmentObservation } from "../test/archetypes/quadrupedAttachmentObservation";
import { prepareQuadrupedRidePose } from "./prepareQuadrupedRidePose";
import { ofQuadrupedCarriage } from "./ofQuadrupedCarriage";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

type EquidTack = Extract<AutoMovieArchetypeEquine.Tack, "saddle" | "harness" | "both" | "pack">;

describe("prepareQuadrupedRidePose", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "saddle" }, 41));
  const species = speciesQuadrupedArchetype(horse);
  const source = readQuadrupedJoints(horse);
  const prepared = requireArchetypeFixture(prepareQuadrupedRidePose(horse, ofQuadrupedCarriage(horse, species), source));
  const neutralGoals = {
    leftFore: { z: source.limbs.leftFore[4]!.z, lift: 0, fold: 0 },
    rightFore: { z: source.limbs.rightFore[4]!.z, lift: 0, fold: 0 },
    leftHind: { z: source.limbs.leftHind[4]!.z, lift: 0, fold: 0 },
    rightHind: { z: source.limbs.rightHind[4]!.z, lift: 0, fold: 0 },
  };

  test("emits a posed archetype matching the neutral seat frame and hindquarters motion", (): void => {
    const sample = prepared(neutralGoals, 0, 0);
    const posed = sample.sample();
    const fastSeat = sample.frame("seat");
    assert.ok(fastSeat !== undefined);
    assert.ok(
      AutoMovieEngineVector3.distance(
        fastSeat.translation,
        posed.affordance("seat").frame.translation,
      ) <= 1e-9,
    );
    const quarters = sample.quarters();
    assert.ok(AutoMovieEngineVector3.length(quarters.translation) <= 1e-6);
  });

  test("returns undefined from frame() for unknown contact ids and preserves the neutral model", (): void => {
    assert.equal(prepared(neutralGoals, 0, 0).frame("noSuchContact"), undefined);
    const liftedGoals = {
      ...neutralGoals,
      leftFore: { z: source.limbs.leftFore[4]!.z + 0.1, lift: 0.08, fold: 25 },
    };
    const lifted = prepared(liftedGoals, 5, 0).sample();
    assert.notEqual(lifted, horse);
    assert.equal(lifted.parts.length, horse.parts.length);
  });
});

describe("prepareQuadrupedRidePose across bodies", (): void => {
  const lead = { width: 0.02, thickness: 0.003, leadLength: 0.6, leadRadius: 0.004 };
  const equids = {
    horse: (tack: EquidTack) => requireArchetypeFixture(AutoMovieArchetypeHorse.create({ withersHeight: 1.615, tack, tempo: 0, stirrupDrop: 0.575 }, 43)),
    donkey: (tack: EquidTack) => requireArchetypeFixture(AutoMovieArchetypeDonkey.create({ withersHeight: 1.1262, tack, tempo: 0, stirrupDrop: 0.575 }, 43)),
    pony: (tack: EquidTack) => requireArchetypeFixture(AutoMovieArchetypePony.create({ breed: "connemara", tack, tempo: 0, stirrupDrop: 0.575 }, 43)),
    mule: (tack: EquidTack) => requireArchetypeFixture(AutoMovieArchetypeMule.create({ sex: "female", tack, tempo: 0, stirrupDrop: 0.575 }, 43)),
  } as const;

  for (const [name, create] of Object.entries(equids))
    for (const tack of ["saddle", "harness", "both", "pack"] as const)
      test(`keeps a ${name} under ${tack} attached, grounded at its goals and its reins in hand`, (): void => {
        const animal = create(tack);
        quadrupedAttachmentObservation(animal, speciesQuadrupedArchetype(animal), animal.dimensions.withersHeight!, 2, ["leftRein", "rightRein", "lead"]);
      });

  for (const cohort of ["pet", "show", "sled"] as const)
    test(`keeps a ${cohort} dog on its collar lead attached and grounded at its goals`, (): void => {
      const dog = requireArchetypeFixture(AutoMovieArchetypeDog.create({ mass: 22, cohort, tempo: 0, collar: lead }, 43));
      quadrupedAttachmentObservation(dog, speciesQuadrupedArchetype(dog), dog.dimensions.withersHeight!);
    });

  test("rests a capsule terminal on its whole rounded solid", (): void => {
    // Swapping each cylinder pastern for a capsule of the same bar extends it by one radius at each end.
    const dog = requireArchetypeFixture(AutoMovieArchetypeDog.create({ mass: 22, cohort: "pet", tempo: 0, collar: lead }, 43));
    const parts = dog.parts.map((part) => {
      if (!part.id.endsWith("Pastern")) return part;
      assert.ok(part.geometry.type === "primitive" && part.geometry.shape.type === "cylinder", part.id);
      return { ...part, geometry: { ...part.geometry, shape: { ...part.geometry.shape, type: "capsule" as const } } };
    });
    const rounded = dog.reposed(parts, dog.affordances.map((contact) => contact.frame));
    quadrupedAttachmentObservation(rounded, speciesQuadrupedArchetype(rounded), rounded.dimensions.withersHeight!);
  });

  for (const [name, create] of [
    ["ox", () => requireArchetypeFixture(AutoMovieArchetypeOx.create({ mass: 300, tempo: 0, lead }, 73))],
    ["camel", () => requireArchetypeFixture(AutoMovieArchetypeCamel.create({ mass: 450, tempo: 0, lead }, 73))],
    ["deer", () => requireArchetypeFixture(AutoMovieArchetypeDeer.create({ mass: 70, tempo: 0, lead }, 73))],
  ] as const)
    test(`keeps a led ${name} attached and grounded at its goals`, (): void => {
      const animal = create();
      quadrupedAttachmentObservation(animal, speciesQuadrupedArchetype(animal), animal.dimensions.withersHeight!);
    });
});
