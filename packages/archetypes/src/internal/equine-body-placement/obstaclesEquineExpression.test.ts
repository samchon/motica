import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieModelPart, IAutoMovieTransform } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { findQuadrupedBarrel } from "../quadruped-anatomy/findQuadrupedBarrel";
import { obstaclesEquineExpression } from "./obstaclesEquineExpression";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("obstaclesEquineExpression", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 57));
  const upright: IAutoMovieTransform = {
    translation: { x: 0, y: 0, z: 0 },
    rotation: AutoMovieEngineQuaternion.identity(),
    scale: { x: 1, y: 1, z: 1 },
  };
  const pose = { archetype: horse, placement: upright };
  const bars: IAutoMovieModelPart[] = horse.parts.filter(
    (part: IAutoMovieModelPart): boolean =>
      part.transform !== null &&
      part.geometry.type === "primitive" &&
      (part.geometry.shape.type === "capsule" || part.geometry.shape.type === "cylinder") &&
      findQuadrupedBarrel(horse, part.id) === undefined,
  );

  test("turns every capsule and cylinder bar into a bar of its radius between its ends", (): void => {
    const obstacles = obstaclesEquineExpression(pose, pose);
    assert.ok(bars.length > 0, "the horse has capsule or cylinder bars");
    assert.deepEqual(
      obstacles.filter((each): boolean => each.kind === "bar").map(({ id }): string => id).sort(),
      bars.map(({ id }): string => id).sort(),
    );
    for (const part of bars) {
      const obstacle = obstacles.find((each): boolean => each.id === part.id);
      assert.ok(obstacle !== undefined && obstacle.kind === "bar", part.id);
      assert.ok(part.transform !== null && part.geometry.type === "primitive");
      const shape = part.geometry.shape;
      assert.ok(shape.type === "capsule" || shape.type === "cylinder");
      assert.equal(obstacle.radius, shape.radius);
      const half = AutoMovieEngineQuaternion.rotateVector(part.transform.rotation, { x: 0, y: shape.height / 2, z: 0 });
      assert.ok(AutoMovieEngineVector3.distance(obstacle.from, AutoMovieEngineVector3.subtract(part.transform.translation, half)) <= 1e-9, part.id);
      assert.ok(AutoMovieEngineVector3.distance(obstacle.to, AutoMovieEngineVector3.add(part.transform.translation, half)) <= 1e-9, part.id);
    }
  });

  test("turns a quadruped's barrel into a solid hull", (): void => {
    const obstacles = obstaclesEquineExpression(pose, pose);
    const hulls = obstacles.filter((each): boolean => each.kind === "solid");
    assert.ok(hulls.length > 0);
    for (const hull of hulls) assert.ok(findQuadrupedBarrel(horse, hull.id) !== undefined, hull.id);
  });

  test("reads the other body in the base's model space", (): void => {
    const shift: IAutoMovieTransform = { ...upright, translation: { x: 0, y: 0, z: -3 } };
    const near = obstaclesEquineExpression(pose, pose);
    const far = obstaclesEquineExpression(pose, { archetype: horse, placement: { ...upright, translation: { x: 0, y: 0, z: 3 } } });
    const moved = obstaclesEquineExpression({ archetype: horse, placement: shift }, pose);
    assert.ok(near.some((each): boolean => each.kind === "bar"), "the other body has bars to move");
    for (const [index, obstacle] of near.entries()) {
      const there = far[index];
      const here = moved[index];
      assert.ok(there !== undefined && here !== undefined);
      if (obstacle.kind !== "bar" || there.kind !== "bar" || here.kind !== "bar") continue;
      assert.ok(AutoMovieEngineVector3.distance(there.from, AutoMovieEngineVector3.add(obstacle.from, { x: 0, y: 0, z: 3 })) <= 1e-9, obstacle.id);
      // Moving the base back by 3 m puts the other 3 m further ahead in its space.
      assert.ok(AutoMovieEngineVector3.distance(here.from, there.from) <= 1e-9, obstacle.id);
    }
  });
});
