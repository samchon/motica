import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieModelPart, IAutoMovieTransform } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { ofQuadrupedCarriage } from "../quadruped-placement/ofQuadrupedCarriage";
import { poseQuadrupedSkeletonArchetype } from "./poseQuadrupedSkeletonArchetype";
import { speciesQuadrupedArchetype } from "./speciesQuadrupedArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("poseQuadrupedSkeletonArchetype", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 31));
  const carriers = ofQuadrupedCarriage(horse, speciesQuadrupedArchetype(horse));

  test("leaves every part where it stands when no joint turns", (): void => {
    const posed = poseQuadrupedSkeletonArchetype(horse, [], carriers.parts, carriers.contacts);
    for (const [place, part] of horse.parts.entries()) {
      const after: IAutoMovieModelPart | undefined = posed.parts[place];
      assert.ok(after !== undefined && (part.transform === null) === (after.transform === null));
      if (part.transform !== null && after.transform !== null)
        assert.ok(AutoMovieEngineVector3.distance(after.transform.translation, part.transform.translation) <= 1e-9, part.id);
    }
  });

  test("carries every carried part with a lifted root", (): void => {
    const root: IAutoMovieTransform = {
      translation: { x: 0, y: 0.25, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    };
    const posed = poseQuadrupedSkeletonArchetype(horse, [], carriers.parts, carriers.contacts, root);
    for (const [place, part] of horse.parts.entries()) {
      const after: IAutoMovieModelPart | undefined = posed.parts[place];
      if (carriers.parts[place] === undefined || part.transform === null || after === undefined || after.transform === null) continue;
      assert.ok(Math.abs(after.transform.translation.y - part.transform.translation.y - 0.25) <= 1e-9, part.id);
    }
  });
});
