import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieModelPart } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { prepareQuadrupedFrames } from "./prepareQuadrupedFrames";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function length(part: IAutoMovieModelPart): number {
  assert.equal(part.geometry.type, "primitive");
  if (part.geometry.type !== "primitive") return NaN;
  const shape = part.geometry.shape;
  assert.ok(shape.type === "capsule" || shape.type === "cylinder");
  return "height" in shape ? shape.height : NaN;
}

describe("prepareQuadrupedFrames", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create());
  const chain: readonly AutoMovieArchetypeQuadrupedBody.Bone[] = [
    "leftForeHumerus",
    "leftForeRadius",
    "leftForeCannon",
    "leftForePastern",
  ];

  test("puts each bar's frame at its upper joint, where the bar above it ends", (): void => {
    const frames = prepareQuadrupedFrames(horse, chain)(horse);
    assert.equal(frames.length, chain.length);
    for (let k = 1; k < chain.length; k++) {
      const above = horse.parts.find((part) => part.id === chain[k - 1]);
      const upper = frames[k - 1];
      const lower = frames[k];
      assert.ok(above !== undefined && upper !== undefined && lower !== undefined, `${chain[k]} is framed`);
      const end = AutoMovieEngineQuaternion.rotateVector(upper.rotation, {
        x: 0,
        y: length(above),
        z: 0,
      });
      const joint = lower.translation;
      const top = upper.translation;
      for (const axis of ["x", "y", "z"] as const)
        assert.ok(Math.abs(top[axis] + end[axis] - joint[axis]) < 1e-9, `${chain[k]} ${axis}`);
    }
  });

  test("keeps each bar's displayed turn and scale", (): void => {
    const frames = prepareQuadrupedFrames(horse, chain)(horse);
    chain.forEach((bone, k): void => {
      const part = horse.parts.find((candidate) => candidate.id === bone)!;
      assert.deepEqual(frames[k]!.rotation, part.transform!.rotation);
      assert.deepEqual(frames[k]!.scale, part.transform!.scale);
    });
  });

  test("refuses a bone part with no transform", (): void => {
    const bare = {
      archetype: horse.archetype,
      record: horse.record,
      parts: horse.parts.map((part) => (part.id === "leftForeRadius" ? { ...part, transform: null } : part)),
    };
    assert.throws(
      () => prepareQuadrupedFrames(horse, chain)(bare),
      (error: unknown) =>
        error instanceof RangeError && error.message === "The quadruped has no transformed leftForeRadius part",
    );
  });
});
