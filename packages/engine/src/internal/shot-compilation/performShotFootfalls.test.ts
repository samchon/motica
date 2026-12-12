import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieBeatEndFootPlant,
  IAutoMoviePerformedShot,
  IAutoMovieVector3,
} from "@automovie/interface";

import { performShotFootfalls } from "./performShotFootfalls";

const plant = (
  foot: AutoMovieHumanoidBone,
  start: number,
  touchdown?: IAutoMovieVector3,
): IAutoMovieBeatEndFootPlant => ({
  foot,
  start,
  end: start + 0.1,
  position: { x: start, y: 0, z: 0 },
  touchdown,
});

describe("performShotFootfalls", (): void => {
  test("each plant with a touchdown is one footfall, ordered by time then id", (): void => {
    const down: IAutoMovieVector3 = { x: 0, y: -1, z: 0 };
    const plants: IAutoMoviePerformedShot.IPlant[] = [
      { node: "bo", plants: [plant("leftFoot", 0.5, down)] },
      {
        node: "ada",
        plants: [plant("rightFoot", 0.5, down), plant("leftFoot", 0.25, down), plant("leftFoot", 1)],
      },
    ];
    const footfalls = performShotFootfalls(plants);
    assert.deepEqual(footfalls, [
      { id: "footfall:ada:leftFoot:0.250000", node: "ada", foot: "leftFoot", time: 0.25, point: { x: 0.25, y: 0, z: 0 }, velocity: down },
      { id: "footfall:ada:rightFoot:0.500000", node: "ada", foot: "rightFoot", time: 0.5, point: { x: 0.5, y: 0, z: 0 }, velocity: down },
      { id: "footfall:bo:leftFoot:0.500000", node: "bo", foot: "leftFoot", time: 0.5, point: { x: 0.5, y: 0, z: 0 }, velocity: down },
    ]);
    assert.notEqual(footfalls[0]!.velocity, down);
  });

  test("no plants make no footfalls", (): void => {
    assert.deepEqual(performShotFootfalls([]), []);
  });
});
