import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex, AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieBodyMeasure,
  IAutoMovieBone,
  IAutoMovieQuaternion,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import type { IAssembleCostumeArmourWearer } from "./IAssembleCostumeArmourWearer";
import { restFrameCostumeArmour } from "./restFrameCostumeArmour";

const MEASURE: IAutoMovieBodyMeasure = {
  stature: 1.75,
  mass: 75,
  hipHeight: 0.92,
  hipHalfWidth: 0.09,
  waistHeight: 1.05,
  chestHeight: 1.3,
  neckHeight: 1.5,
  headHeight: 1.55,
  eyeHeight: 1.63,
  headRadius: 0.1,
  shoulderHeight: 1.45,
  shoulderHalfWidth: 0.2,
  upperArm: 0.3,
  forearm: 0.27,
  hand: 0.19,
  thigh: 0.45,
  shank: 0.42,
  ankleHeight: 0.08,
  footLength: 0.26,
  heel: 0.05,
  footBreadth: 0.1,
  handBreadth: 0.085,
  chestDepth: 0.24,
  chestBreadth: 0.34,
  upperArmRadius: 0.05,
  forearmRadius: 0.04,
  thighRadius: 0.08,
  shankRadius: 0.05,
};

const HIPS: IAutoMovieQuaternion = AutoMovieEngineQuaternion.normalize({
  x: 0,
  y: 0.3,
  z: 0,
  w: 1,
});
const SPINE: IAutoMovieQuaternion = AutoMovieEngineQuaternion.normalize({
  x: 0.2,
  y: 0,
  z: 0,
  w: 1,
});
const CHEST: IAutoMovieQuaternion = AutoMovieEngineQuaternion.normalize({
  x: 0,
  y: 0,
  z: -0.1,
  w: 1,
});

function record(
  bone: AutoMovieHumanoidBone,
  parent: AutoMovieHumanoidBone | null,
  rotation: IAutoMovieQuaternion,
): IAutoMovieBone {
  return {
    bone,
    parent,
    rest: {
      translation: { x: 0, y: 0.1, z: 0 },
      rotation,
      scale: { x: 1, y: 1, z: 1 },
    },
    constraint: null,
  };
}

function wearer(withSpine: boolean): IAssembleCostumeArmourWearer {
  const rest: (IAutoMovieVector3 | undefined)[] = [];
  const bones: (IAutoMovieBone | undefined)[] = [];
  rest[AutoMovieEngineBoneIndex.chest] = { x: 0, y: 1.3, z: 0.02 };
  bones[AutoMovieEngineBoneIndex.hips] = record("hips", null, HIPS);
  if (withSpine)
    bones[AutoMovieEngineBoneIndex.spine] = record("spine", "hips", SPINE);
  bones[AutoMovieEngineBoneIndex.chest] = record("chest", "spine", CHEST);
  return { rest, bones, measure: MEASURE };
}

describe("restFrameCostumeArmour", (): void => {
  test("chains the rest rotations from the root and stands on the rest joint", (): void => {
    const frame: IAutoMovieTransform = requireArchetypeFixture(restFrameCostumeArmour(wearer(true), "chest"));
    const expected: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      AutoMovieEngineQuaternion.multiply(HIPS, SPINE),
      CHEST,
    );
    for (const axis of [
      { x: 1, y: 0, z: 0 },
      { x: 0, y: 1, z: 0 },
      { x: 0, y: 0, z: 1 },
    ])
      assert.ok(
        vclose(
          AutoMovieEngineQuaternion.rotateVector(frame.rotation, axis),
          AutoMovieEngineQuaternion.rotateVector(expected, axis),
          1e-12,
        ),
      );
    assert.ok(vclose(frame.translation, { x: 0, y: 1.3, z: 0.02 }));
    assert.deepEqual(frame.scale, { x: 1, y: 1, z: 1 });
  });

  test("refuses a chain with a missing ancestor, naming it", (): void => {
    const refused = restFrameCostumeArmour(wearer(false), "chest");
    assert.ok(!refused.success);
    assert.equal(refused.value, null);
    assert.equal(refused.errors[0]?.path, "$input.body");
    assert.equal(refused.errors[0]?.value, "spine");
  });
});
