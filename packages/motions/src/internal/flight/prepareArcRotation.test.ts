import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineFilmTolerance, AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieMotionHumanPosture, IAutoMovieQuaternion, IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { prepareReadPreparedRotation } from "../prepared-track-sampling/prepareReadPreparedRotation";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareArcRotation } from "./prepareArcRotation";

describe("prepareArcRotation", (): void => {
  test("refines a smoothly turning inherited heading within the film angular refinement tolerance", (): void => {
    const startRot: IAutoMovieQuaternion = AutoMovieEngineQuaternion.identity();
    function beneath(t: number): IAutoMovieResult<IAutoMovieMotionHumanPosture, IAutoMovieMotionError, null> {
      return {
        success: true,
        value: {
          root: { x: 0, y: 1, z: 0 },
          yaw: 90 * Math.min(1, Math.max(0, t)),
          pitch: 0,
          roll: 0,
          joints: {},
          limbs: {},
        },
      };
    }
    const read: ReturnType<typeof prepareReadPreparedRotation> =
      prepareReadPreparedRotation(requireMotionValue(
        prepareArcRotation(0, 1, startRot, beneath, []),
      ));
    const tolRad: number =
      (AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE * Math.PI) / 180;

    for (const t of [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1]) {
      const expected: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(
        90 * t,
      );
      const err: number = AutoMovieEngineQuaternion.angle(read(t), expected);
      assert.ok(err <= tolRad + 1e-9, `t=${t} err=${err}`);
    }
  });
});
