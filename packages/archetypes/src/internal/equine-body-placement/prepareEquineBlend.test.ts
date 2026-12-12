import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieModelPart, IAutoMovieTransform, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { prepareEquineBlend } from "./prepareEquineBlend";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("prepareEquineBlend", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 71));
  const blend = prepareEquineBlend(horse, horse);
  const upright: IAutoMovieTransform = {
    translation: { x: 0, y: 0, z: 0 },
    rotation: AutoMovieEngineQuaternion.identity(),
    scale: { x: 1, y: 1, z: 1 },
  };
  const moved = (x: number, y: number): IAutoMovieTransform => ({ ...upright, translation: { x, y, z: 0 } });
  /** The translation of each rigid part, in model order. */
  const places = (model: typeof horse): IAutoMovieVector3[] =>
    model.parts.flatMap((part: IAutoMovieModelPart): IAutoMovieVector3[] =>
      part.transform === null ||
      (part.geometry.type === "mesh" && part.geometry.mesh.partSkin !== undefined)
        ? []
        : [part.transform.translation],
    );

  test("keeps the skin in its bind frame while the joint parts move", (): void => {
    const original: IAutoMovieModelPart | undefined = horse.parts.find(
      (part: IAutoMovieModelPart): boolean => part.id === "skin",
    );
    assert.ok(
      original?.geometry.type === "mesh" && original.geometry.mesh.partSkin,
    );
    for (const share of [0, 0.5, 1]) {
      const posed: IAutoMovieModelPart | undefined = blend(
        moved(2, 0), upright, share,
      ).parts.find((part: IAutoMovieModelPart): boolean => part.id === "skin");
      assert.deepEqual(posed?.transform, original.transform, `share ${share}`);
      assert.deepEqual(posed?.geometry, original.geometry, `share ${share}`);
    }
  });

  test("ends on the second pose in its own placement", (): void => {
    const end = blend(moved(2, 0), upright, 1);
    for (const [index, place] of places(end).entries()) {
      const rest = places(horse)[index];
      assert.ok(rest !== undefined && AutoMovieEngineVector3.distance(place, rest) <= 1e-9, `part ${index}`);
    }
  });

  test("starts on the first pose read in the second's placement", (): void => {
    const start = blend(moved(2, 0), upright, 0);
    for (const [index, place] of places(start).entries()) {
      const rest = places(horse)[index];
      assert.ok(rest !== undefined && AutoMovieEngineVector3.distance(place, AutoMovieEngineVector3.add(rest, { x: 2, y: 0, z: 0 })) <= 1e-9, `part ${index}`);
    }
  });

  test("blends the translation linearly by the share", (): void => {
    const half = blend(moved(2, 0), upright, 0.5);
    for (const [index, place] of places(half).entries()) {
      const rest = places(horse)[index];
      assert.ok(rest !== undefined && AutoMovieEngineVector3.distance(place, AutoMovieEngineVector3.add(rest, { x: 1, y: 0, z: 0 })) <= 1e-9, `part ${index}`);
    }
  });

  test("raises a body that would pass under the floor by one rigid lift", (): void => {
    const sunk = blend(moved(0, -0.5), upright, 0);
    const lifts: number[] = places(sunk).map((place, index: number): number => place.y - (places(horse)[index]?.y ?? Number.NaN) + 0.5);
    const first: number | undefined = lifts[0];
    assert.ok(first !== undefined && first > 0 && first <= 0.5 + 1e-9);
    for (const lift of lifts) assert.ok(Math.abs(lift - first) <= 1e-9);
  });
});
