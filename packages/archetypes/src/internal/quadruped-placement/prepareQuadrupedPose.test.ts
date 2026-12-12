import { qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModelPart, IAutoMovieTransform } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { readQuadrupedJoints } from "../quadruped-anatomy/readQuadrupedJoints";
import { QuadrupedRecord } from "./QuadrupedRecord";
import { ofQuadrupedCarriage } from "./ofQuadrupedCarriage";
import { prepareQuadrupedPose } from "./prepareQuadrupedPose";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("prepareQuadrupedPose", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({}, 1));
  const carriage = ofQuadrupedCarriage(horse, QuadrupedRecord(horse).species);
  const pose = prepareQuadrupedPose(horse, carriage.parts, carriage.contacts);
  const limbs = readQuadrupedJoints(horse).limbs;

  test("emits the neutral model again from its own joints", (): void => {
    const emitted = pose.sample(limbs).animal;
    assert.deepEqual(
      emitted.parts.map((part: IAutoMovieModelPart): string => part.id),
      horse.parts.map((part: IAutoMovieModelPart): string => part.id),
    );
    emitted.parts.forEach((part: IAutoMovieModelPart, place: number): void => {
      const was: IAutoMovieTransform | null | undefined = horse.parts[place]?.transform;
      assert.ok(part.transform !== null && was !== null && was !== undefined);
      assert.ok(vclose(part.transform.translation, was.translation, 1e-9) && qclose(part.transform.rotation, was.rotation, 1e-9), part.id);
    });
  });

  test("raises the body's floor by exactly the root's lift", (): void => {
    const lifted: IAutoMovieTransform = {
      translation: { x: 0, y: 0.3, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    };
    const floor: number = pose.bodyFloor(pose.read().frames);
    assert.ok(Math.abs(pose.bodyFloor(pose.read(lifted).frames) - (floor + 0.3)) <= 1e-12);
  });

  test("refuses a hoof goal its bars cannot reach", (): void => {
    const hoof = limbs.leftFore[limbs.leftFore.length - 1];
    assert.ok(hoof !== undefined);
    const stretched = { ...limbs, leftFore: [...limbs.leftFore.slice(0, -1), { ...hoof, y: hoof.y - 0.01 }] };
    assert.throws((): unknown => pose.sample(stretched), RangeError);
  });
});
