import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieKeyframe,
  IAutoMovieMotion,
  IAutoMoviePlantPerformShotStanceFeet,
  IAutoMovieVector3,
} from "@automovie/interface";

import { nclose, vclose } from "@automovie/config";
import { levelSupportFloor } from "../test/engine/levelSupportFloor";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { plantPerformShotStanceFeet } from "./plantPerformShotStanceFeet";

// Only the eligibility gate is exercised: none of these actors reaches the
// pose sampler, so the skeleton reader must never be asked.
const props = (
  motions: Record<string, object>,
  previous: object | null,
  nodes: string[],
): IAutoMoviePlantPerformShotStanceFeet.IProps =>
  ({
    staged: {
      scene: {
        nodes: nodes.map((id) => ({
          id,
          transform: { translation: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
        })),
      },
    },
    motions: motions as Record<string, IAutoMovieMotion>,
    previous,
    skeleton: (): never => {
      throw new Error("an ineligible actor reads no skeleton");
    },
    jointAxes: undefined,
    restFrames: undefined,
  }) as unknown as IAutoMoviePlantPerformShotStanceFeet.IProps;

describe("plantPerformShotStanceFeet", (): void => {
  test("a motion with neither a gait cycle nor opening plants is not planted", (): void => {
    assert.deepEqual(plantPerformShotStanceFeet(props({ ada: { gaitCycle: null } }, null, ["ada"])), []);
    assert.deepEqual(plantPerformShotStanceFeet(props({ ada: {} }, { actors: [] }, ["ada"])), []);
  });

  test("opening plants of another actor do not make this one eligible", (): void => {
    const previous = { actors: [{ node: "bo", footPlants: [] }] };
    assert.deepEqual(plantPerformShotStanceFeet(props({ ada: { gaitCycle: null } }, previous, ["ada"])), []);
  });

  test("a gait-bearing motion without a staged node is skipped", (): void => {
    assert.deepEqual(plantPerformShotStanceFeet(props({ ada: { gaitCycle: { period: 1 } } }, null, [])), []);
  });

  test("without an admission no support scope is prepared, so no motions plant nothing", (): void => {
    assert.deepEqual(plantPerformShotStanceFeet(props({}, null, ["ada"])), []);
  });

  /**
   * Root-only stage support keeps the sampled path and a held post-clip root.
   *
   * @evidence contracts/development/testing.md#independent-expectations The authored root is x = t through second 1, then holds at x = 1. The 24 Hz grid first clears the path at second 1/3 when support switches at 3/8 rather than the exact seam of 5/16.
   */
  test("checks a root-only clip against its support windows without planting it", (): void => {
    let jointReads: number = 0;
    const stagedRoot = {
      translation: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    };
    const motion: IAutoMovieMotion = {
      id: "root-path",
      skeleton: "rig",
      duration: 1,
      loop: "none",
      keyframes: [0, 1].map((time): IAutoMovieKeyframe => ({
        time,
        pose: {
          skeleton: "rig",
          root: time === 0 ? null : { ...stagedRoot, translation: { x: time, y: 0, z: 0 } },
          get joints(): IAutoMovieKeyframe["pose"]["joints"] {
            ++jointReads;
            return [{ bone: "hips", flexion: 5 * time, abduction: null, twist: null }];
          },
        },
        expression: null,
        easing: "linear",
        bezier: null,
      })),
    };
    function check(seam: number, held: string): AutoMovieEngineViolationCollector {
      const motions: Record<string, IAutoMovieMotion> = { knightA: motion };
      const out = new AutoMovieEngineViolationCollector();
      const plants = plantPerformShotStanceFeet(
        {
          staged: {
            scene: {
              id: "hall",
              name: null,
              nodes: [{ id: "knightA", model: "knightA", motion: null, pose: null, transform: stagedRoot }],
              cameras: [],
              lights: [],
              space: {
                id: "hall",
                surfaces: [
                  levelSupportFloor("path", -1, 5 / 16, 0),
                  levelSupportFloor("room", 5 / 16, 1, 0),
                  levelSupportFloor("far", 2, 3, 0),
                ],
                walkable: ["path", "room", "far"],
              },
            },
            mounts: [],
            supports: [
              {
                node: "knightA",
                windows: [
                  { from: 0, surfaces: ["path"] },
                  { from: seam, surfaces: ["room"] },
                  { from: 1.25, surfaces: [held] },
                ],
              },
            ],
          },
          motions,
          previous: null,
          skeleton: () => null,
          jointAxes: undefined,
          restFrames: undefined,
        },
        { duration: 1.5, out },
      );
      assert.ok(plants.length === 0 && motions.knightA === motion, "root support checks leave the unplanted clip untouched");
      return out;
    }
    assert.deepEqual(check(5 / 16, "room").items, [], "the exact seam and held endpoint admit");
    for (const [seam, held, time, x] of [
      [3 / 8, "room", 1 / 3, 1 / 3],
      [5 / 16, "far", 1.25, 1],
    ] as const) {
      const { items } = check(seam, held);
      const value = items[0]?.value as { time: number; position: IAutoMovieVector3 } | undefined;
      assert.ok(
        items.length === 1 &&
          items[0]?.path === '$compiled["knightA"].support' &&
          value !== undefined &&
          nclose(value.time, time) &&
          vclose(value.position, { x, y: 0, z: 0 }),
        `the root misses its assigned floor at ${time}s`,
      );
    }
    assert.equal(jointReads, 0, "no joint lists are read for root support");
  });
});
