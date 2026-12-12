import { qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import type { IHumanLimbBeneathGoal } from "../reach-placement/IHumanLimbBeneathGoal";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { preparedCurve } from "../test/motions/preparedCurve";
import { preparedMotion } from "../test/motions/preparedMotion";
import type { IHeld } from "./IHeld";
import { prepareHeldAt } from "./prepareHeldAt";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("prepareHeldAt", () => {
  test("reads the limb goal held beneath on the requested arm inside its half-open window and refuses outside the window or on an unheld side", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const beneathPart: IAutoMovieMotionHumanPreparedPart = preparedMotion.part({
      tracks: [
        {
          type: "limb",
          limb: "rightArm",
          start: 0.2,
          end: 0.8,
          position: preparedCurve.line(1, [0.2, 1.1, 0.35], [0.2, 1.2, 0.35]),
          rotation: preparedCurve.yaw(1, 0),
          swivel: preparedCurve.held(0),
          twist: preparedCurve.held(0),
        },
      ],
    });
    const base: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const context: IAutoMovieMotionHumanActionContext = {
      ...base,
      beneath: [beneathPart],
    };

    const readRight: ReturnType<typeof prepareHeldAt> = prepareHeldAt(context, "right", 1);
    const held: IHeld = requireMotionValue(readRight(0.5));
    assert.equal(held.side, "right");
    assert.equal(held.beneath.limb, "rightArm");
    const sampled: IHumanLimbBeneathGoal = requireMotionValue(held.beneath.goal(0.5));
    assert.ok(vclose(sampled.point, { x: 0.2, y: 1.15, z: 0.35 }, 1e-12));
    assert.ok(vclose(sampled.world, { x: 0.2, y: 1.15, z: 0.35 }, 1e-12));
    assert.ok(qclose(sampled.rotation, { x: 0, y: 0, z: 0, w: 1 }, 1e-12));

    const outside: ReturnType<typeof readMotionFinding> = readMotionFinding(readRight(0.8));
    assert.deepEqual([outside.kind, outside.axis, outside.value], ["parameter", "sides[1]", "right"]);

    const readLeft: ReturnType<typeof prepareHeldAt> = prepareHeldAt(context, "left", 0);
    const unheld: ReturnType<typeof readMotionFinding> = readMotionFinding(readLeft(0.5));
    assert.deepEqual([unheld.kind, unheld.axis, unheld.value], ["parameter", "sides[0]", "left"]);
  });
});
