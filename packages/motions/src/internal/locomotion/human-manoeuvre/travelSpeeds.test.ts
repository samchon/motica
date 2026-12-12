import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanEnsemble,
  IAutoMovieMotionHumanFormation,
  IAutoMovieMotionHumanManoeuvre,
} from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { resolve } from "../../ensemble/human-ensemble-members/resolve";
import { travelSpeeds } from "./travelSpeeds";

const formation: IAutoMovieMotionHumanFormation = {
  blocks: [
    {
      layout: { kind: "line", ranks: 1, files: 2, spacing: { lateral: 0.8, depth: 1.2 } },
      count: 2,
    },
  ],
  frame: { kind: "fixed", at: { x: 0, y: 0, z: 0 }, heading: 0 },
};

function gait(
  name: IAutoMovieMotionHumanManoeuvre["gait"],
): IAutoMovieMotionHumanManoeuvre {
  return {
    from: formation,
    to: formation,
    rule: "wheel",
    on: { of: "order", event: "start" },
    time: 0,
    ...(name === undefined ? {} : { gait: name }),
  };
}

describe("travelSpeeds", async () => {
  const base = await humanFixtureBody("m-average");

  function members(...hips: number[]): IAutoMovieMotionHumanEnsemble.IMember[] {
    return hips.map(
      (hipHeight: number, index: number): IAutoMovieMotionHumanEnsemble.IMember =>
        requireMotionValue(resolve({
          id: "squad",
          seed: "s",
          count: 1,
          bodies: [{ ...base, measure: { ...base.measure, hipHeight } }],
          places: [{ at: { x: index, y: 0, z: 0 }, yaw: 0 }],
        })).members[0]!,
    );
  }
  test("walks and runs at a Froude speed, so four times the leg goes twice as fast", () => {
    for (const name of ["walk", "run"] as const) {
      const [short, long] = travelSpeeds(members(0.5, 2), gait(name));
      assert.ok(Math.abs(long! / short! - 2) <= 1e-12, name);
    }
  });

  test("runs faster than it walks on the same leg", () => {
    const [walk] = travelSpeeds(members(0.9), gait("walk"));
    const [run] = travelSpeeds(members(0.9), gait("run"));
    assert.ok(run! > walk!);
  });

  test("drills at the regulation's step times its cadence, whatever the leg", () => {
    // Quick time: 30-inch steps, 120 a minute; double time: 180 a minute.
    assert.deepEqual(
      travelSpeeds(members(0.8, 1), gait("march")).map((v: number) => Math.round(v * 1e9) / 1e9),
      [1.524, 1.524],
    );
    assert.deepEqual(
      travelSpeeds(members(0.8), gait("double")).map((v: number) => Math.round(v * 1e9) / 1e9),
      [2.286],
    );
  });
});
