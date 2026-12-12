import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IAutoMovieMotionError, IAutoMovieMotionHumanPosture, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";
import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineGravity } from "@automovie/engine";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareLeantHumanBalance } from "./prepareLeantHumanBalance";
import { readHumanBalanceFeetCentre } from "./readHumanBalanceFeetCentre";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");
const ID = { x: 0, y: 0, z: 0, w: 1 } as const;

describe("prepareLeantHumanBalance", () => {
  test("computes exact horizontal COM shift balancing external torque against body weight", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const context = motionActionContext(body, {});
    const posture = context.entry.posture;
    const base = readHumanBalanceFeetCentre(posture);
    const weight: number = body.massModel.mass * AutoMovieEngineGravity.STANDARD;

    // A horizontal force F = (0, 0, +100 N) applied 1.0 m directly above the feet centre
    // creates moment r x F = (0, 1, 0) x (0, 0, 100) = (+100, 0, 0) N*m.
    // Balancing shift is (M_z / W, 0, -M_x / W) = (0, 0, -100 / W).
    const shift: IAutoMovieVector3 = requireMotionValue(requireMotionValue(prepareLeantHumanBalance(
      context,
      {
        type: "force",
        newtons: { x: 0, y: 0, z: 100 },
        at: {
          type: "world",
          transform: {
            position: { x: base.x, y: base.y + 1.0, z: base.z },
            rotation: ID,
          },
        },
      },
      (): IAutoMovieResult<IAutoMovieMotionHumanPosture, IAutoMovieMotionError, null> => ({ success: true, value: posture }),
    ))(0)).shift;

    assert.ok(nclose(shift.x, 0, 1e-12));
    assert.equal(shift.y, 0);
    assert.ok(nclose(shift.z, -100 / weight, 1e-12));
  });
});
