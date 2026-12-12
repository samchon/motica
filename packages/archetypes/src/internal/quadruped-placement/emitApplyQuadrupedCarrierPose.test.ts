import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieModelPart,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import { QUADRUPED_SKELETON_BONES } from "../quadruped-anatomy/QUADRUPED_SKELETON_BONES";
import { emitApplyQuadrupedCarrierPose } from "./emitApplyQuadrupedCarrierPose";
import { ofQuadrupedCarriage } from "./ofQuadrupedCarriage";
import { prepareQuadrupedFrames } from "./prepareQuadrupedFrames";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function near(actual: number, expected: number): void {
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`);
}

function placed(part: IAutoMovieModelPart): IAutoMovieVector3 {
  assert.ok(part.transform !== null, `${part.id} is placed`);
  return part.transform.translation;
}

function at<T>(items: readonly T[], k: number): T {
  const item: T | undefined = items[k];
  assert.ok(item !== undefined, `item ${k} exists`);
  return item;
}

describe("emitApplyQuadrupedCarrierPose", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create());
  const rest = prepareQuadrupedFrames(horse, QUADRUPED_SKELETON_BONES)(horse);
  const carriage = ofQuadrupedCarriage(horse, AutoMovieArchetypeQuadruped.species(horse));

  test("moves every part and contact with its carrier, leaving the source as it was", (): void => {
    // Every laid bone lifted 0.5 m: every part and contact rises with it, and the skin stays for its joint parts to deform.
    const lifted: (IAutoMovieTransform | undefined)[] = rest.map(
      (frame: IAutoMovieTransform | undefined): IAutoMovieTransform | undefined =>
        frame === undefined
          ? undefined
          : { ...frame, translation: { ...frame.translation, y: frame.translation.y + 0.5 } },
    );
    const before: number[] = horse.parts.map((part): number => placed(part).y);
    const moved = emitApplyQuadrupedCarrierPose(horse, rest, lifted, carriage.parts, carriage.contacts);
    assert.equal(moved.parts.length, horse.parts.length);
    assert.ok(moved.parts.some((part): boolean => part.id === "skin"), "the horse lays its skin");
    moved.parts.forEach((part, k): void => {
      const source: IAutoMovieModelPart = at(horse.parts, k);
      assert.equal(part.id, source.id);
      near(placed(part).y, at(before, k) + (part.id === "skin" ? 0 : 0.5));
      near(placed(part).x, placed(source).x);
    });
    moved.affordances.forEach((contact, k): void =>
      near(contact.frame.translation.y, at(horse.affordances, k).frame.translation.y + 0.5),
    );
    horse.parts.forEach((part, k): void => assert.equal(placed(part).y, before[k]));
  });

  test("moves a part by its own carrier, not the trunk's, when only that bone moves", (): void => {
    // Only the head moves; the trunk's carried parts stay and the head's follow.
    const head = QUADRUPED_SKELETON_BONES.indexOf("head");
    const posed: (IAutoMovieTransform | undefined)[] = rest.map(
      (frame: IAutoMovieTransform | undefined, k: number): IAutoMovieTransform | undefined =>
        k === head && frame !== undefined
          ? { ...frame, translation: { ...frame.translation, z: frame.translation.z + 0.25 } }
          : frame,
    );
    const moved = emitApplyQuadrupedCarrierPose(horse, rest, posed, carriage.parts, carriage.contacts);
    horse.parts.forEach((part, k): void => {
      const shift = part.id === "head" ? 0.25 : carriage.parts[k] === undefined ? 0 : null;
      if (shift === null) return;
      near(placed(at(moved.parts, k)).z, placed(part).z + shift);
    });
  });
});
