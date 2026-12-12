import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { prepareHumanClearanceCrownOpening } from "./prepareHumanClearanceCrownOpening";

test("requires no duck when the authored top clears every crown sample", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const fraction: (second: number) => number = requireMotionValue(prepareHumanClearanceCrownOpening({
    body,
    position: { x: 0, y: 0, z: 0 },
    out: { x: 0, y: 0, z: 1 },
    top: 10,
    outside: 0.1,
    end: 4,
    samples: 4,
    lead: 0.5,
    read: () => uprightAt(-1),
    bow: () => assert.fail("no bow is needed below the ceiling"),
    refuse: () => assert.fail("no crown sample reaches the ceiling"),
  }));

  assert.deepEqual([-1, 0, 2, 4, 5].map(fraction), [0, 0, 0, 0, 0]);
});

test("refuses at the first blocked sample inside the opening", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const seconds: number[] = [];
  const blocked: ReturnType<typeof refuseHumanMotion> = refuseHumanMotion({
    kind: "reach", axis: "opening", value: undefined,
    reason: "the crown remains over the opening", fix: "use a higher opening",
  });

  assert.equal(
    prepareHumanClearanceCrownOpening({
      body,
      position: { x: 0, y: 0, z: 0 },
      out: { x: 0, y: 0, z: 1 },
      top: -1,
      outside: 0.1,
      end: 4,
      samples: 4,
      lead: 0.5,
      read: (second: number): IAutoMovieMotionHumanPosture => {
        seconds.push(second);
        return uprightAt(second < 2 ? 2 : -1);
      },
      bow: (posture: IAutoMovieMotionHumanPosture) => () => posture,
      refuse: (second: number, excess: number): ReturnType<typeof refuseHumanMotion> => {
        assert.equal(second, 2);
        assert.ok(excess > 1);
        return blocked;
      },
    }),
    blocked,
  );
  assert.deepEqual(seconds, [0, 1, 2]);
});

function uprightAt(z: number): IAutoMovieMotionHumanPosture {
  return {
    root: { x: 0, y: 0, z },
    yaw: 0,
    pitch: 0,
    roll: 0,
    joints: {},
    limbs: {},
  };
}
