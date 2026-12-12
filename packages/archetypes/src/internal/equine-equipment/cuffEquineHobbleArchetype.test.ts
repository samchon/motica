import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieModelPart,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeEquine } from "../../animals/AutoMovieArchetypeEquine";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { cuffEquineHobbleArchetype } from "./cuffEquineHobbleArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

type Horse = AutoMovieArchetype<
  AutoMovieArchetypeEquine.Affordance,
  AutoMovieArchetypeEquine.Dimension
>;

const HORSE: Horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({}, 1));
const CANNON: string = AutoMovieArchetypeQuadrupedBody.BONES.leftFore[2];

/** The horse placed 2 m along +X and turned a quarter about up. */
const PLACEMENT: IAutoMovieTransform = {
  translation: { x: 2, y: 0, z: 0 },
  rotation: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
  scale: { x: 1, y: 1, z: 1 },
};

function sample(
  parts: IAutoMovieModelPart[],
): AutoMovieArchetypeRide.ISample<
  AutoMovieArchetypeEquine.Affordance,
  AutoMovieArchetypeEquine.Dimension
> {
  return {
    archetype: HORSE.reposed(parts, HORSE.affordances.map(
      (affordance): IAutoMovieTransform => affordance.frame,
    )),
    placement: PLACEMENT,
    trajectory: {
      distance: 0,
      speed: 0,
      progress: 0,
      curvature: 0,
      reverse: false,
      placement: PLACEMENT,
    },
  };
}

function cannon(): IAutoMovieModelPart {
  const found: IAutoMovieModelPart | undefined = HORSE.parts.find(
    (part: IAutoMovieModelPart): boolean => part.id === CANNON,
  );
  if (found === undefined) throw new Error("the horse has a left fore cannon");
  return found;
}

describe("cuffEquineHobbleArchetype", (): void => {
  test("rides on the cannon's axis 0.05 m short of its lower end, turned with it", (): void => {
    const part: IAutoMovieModelPart = cannon();
    if (
      part.transform === null ||
      part.geometry.type !== "primitive" ||
      (part.geometry.shape.type !== "capsule" &&
        part.geometry.shape.type !== "cylinder")
    )
      return assert.fail("the cannon is a placed bar");
    const frame: IAutoMovieTransform = AutoMovieArchetypeFrame.compose(
      PLACEMENT,
      part.transform,
    );
    const axis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      frame.rotation,
      { x: 0, y: 1, z: 0 },
    );
    const half: number = part.geometry.shape.height / 2;
    const cuff: IAutoMovieTransform = cuffEquineHobbleArchetype(
      sample(HORSE.parts),
      "leftFore",
    );
    assert.deepEqual(cuff.rotation, frame.rotation);
    // From the end the axis reaches, the cuff lies 0.05 m back along it.
    const back: IAutoMovieVector3 = {
      x: frame.translation.x + axis.x * half - cuff.translation.x,
      y: frame.translation.y + axis.y * half - cuff.translation.y,
      z: frame.translation.z + axis.z * half - cuff.translation.z,
    };
    assert.ok(Math.abs(Math.hypot(back.x, back.y, back.z) - 0.05) < 1e-12);
    assert.ok(
      Math.abs(back.x * axis.x + back.y * axis.y + back.z * axis.z - 0.05) <
        1e-12,
    );
    assert.deepEqual(cuff.scale, { x: 1, y: 1, z: 1 });
  });

  test("refuses a cannon that is missing, unplaced or no bar", (): void => {
    const without: IAutoMovieModelPart[] = HORSE.parts.filter(
      (part: IAutoMovieModelPart): boolean => part.id !== CANNON,
    );
    assert.throws(
      (): unknown => cuffEquineHobbleArchetype(sample(without), "leftFore"),
      /missing or unplaced/,
    );
    const ball: IAutoMovieModelPart[] = HORSE.parts.map(
      (part: IAutoMovieModelPart): IAutoMovieModelPart =>
        part.id === CANNON
          ? {
              ...part,
              geometry: {
                type: "primitive",
                shape: { type: "sphere", radius: 0.05 },
              },
            }
          : part,
    );
    assert.throws(
      (): unknown => cuffEquineHobbleArchetype(sample(ball), "leftFore"),
      /not a capsule or cylinder bar/,
    );
  });
});
