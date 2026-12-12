import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanEnsemble,
  IAutoMovieMotionHumanGroup,
  IAutoMovieVector3,
} from "@automovie/interface";

import { groupWave } from "./groupWave";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const wave: IAutoMovieMotionHumanGroup.IWave = {
  ensemble: prepareHumanGroupEnsemble("stand", "stadium", [
    { x: 7, y: 3, z: 22 },
    { x: 1, y: 2, z: 10 },
    { x: 3, y: 1, z: 7 },
  ]),
  from: { x: 1, y: 0, z: 10 },
  direction: { x: 0, y: 0, z: 1 },
  time: 9,
};

describe("groupWave", () => {
  test("delays each seat by its distance ahead over the speed and starts seats at or behind the cue at once", () => {
    // 12 m ahead at the default 12 m/s rises a second late; the default 9 m
    // crest lasts 0.75 s and peaks halfway.
    assert.deepEqual(requireMotionValue(groupWave(wave)), [
      { member: 0, rise: 10, peak: 10.375, down: 10.75 },
      { member: 1, rise: 9, peak: 9.375, down: 9.75 },
      { member: 2, rise: 9, peak: 9.375, down: 9.75 },
    ]);
  });

  test("times the onset by the authored speed and the crest by the width over it", () => {
    assert.deepEqual(requireMotionValue(groupWave({ ...wave, speed: 6, width: 3 }))[0], {
      member: 0,
      rise: 11,
      peak: 11.25,
      down: 11.5,
    });
  });

  test("refuses a speed or a width that is not positive on its own axis", () => {
    for (const [props, axis] of [
      [{ speed: 0 }, "speed"],
      [{ speed: -1 }, "speed"],
      [{ width: 0 }, "width"],
      [{ width: -1 }, "width"],
    ] as const) {
      const finding = readMotionFinding(groupWave({ ...wave, ...props }));
      assert.deepEqual([finding.kind, finding.path], ["parameter", axis]);
    }
  });
});

/** An ensemble of trained members seated at the places, with no body or pool to read. */
function prepareHumanGroupEnsemble(
  id: string,
  seed: string,
  places: readonly IAutoMovieVector3[],
): IAutoMovieMotionHumanEnsemble.IEnsemble {
  return {
    input: {
      id,
      seed,
      count: places.length,
      get bodies(): never {
        throw new Error("scheduling a prepared ensemble reads no body pool");
      },
    },
    members: places.map((at: IAutoMovieVector3, index: number): IAutoMovieMotionHumanEnsemble.IMember => {
      const subject: string = `${id}.${index}`;
      return {
        index,
        subject,
        role: null,
        get body(): never {
          throw new Error("scheduling a prepared member reads no anatomy");
        },
        pool: 0,
        attributes: {},
        proficiency: { type: "level", level: "trained" },
        place: { at, yaw: 90 },
        slot: null,
        detail: "full",
        prop: (name: string): string => `${subject}.${name}`,
      };
    }),
  };
}
