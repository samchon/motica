import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { ORIGIN } from "../reference-frames/ORIGIN";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import type { ICrossingPlan } from "./ICrossingPlan";
import { prepareCrossingClearance } from "./prepareCrossingClearance";

test("an unavailable later posture preserves the crossing's earlier collision", async (): Promise<void> => {
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(
    await humanFixtureBody("m-average"), {}, { offset: 2 },
  );
  const wall: IAutoMovieMotionHumanPropReader = {
    prop: {
      subject: "wall", frame: ORIGIN, points: {}, fixed: true,
      shapes: [{
        id: "panel", material: "wood", kind: "box",
        transform: { ...ORIGIN, position: { x: 0, y: 1, z: 0 } },
        halfExtents: { x: 1, y: 1, z: 0.2 },
      }],
    },
    frame: (): IAutoMovieRigidTransform => ORIGIN,
  };
  const check: ReturnType<typeof prepareCrossingClearance> = prepareCrossingClearance(
    { ...context, prop: (): IAutoMovieMotionHumanPropReader => wall }, ["wall"],
  );
  assert.ok(check.success);
  const lost: IAutoMovieMotionError = toHumanMotionError({
    kind: "affordance", axis: "support", value: "deck",
    reason: "the deck no longer carries the feet", fix: "land on a fixed deck",
  }, 2.01);
  const checked: ReturnType<typeof check.value> = check.value({
    end: 0.01, contacts: [], events: [],
    posture(t: number): ReturnType<ICrossingPlan["posture"]> {
      return t === 0
        ? context.entry.posture
        : { success: false, value: null, errors: [lost] };
    },
  });
  assert.equal(checked.success, false);
  assert.equal(checked.value, null);
  assert.equal(checked.errors.length, 2);
  assert.equal(checked.errors[0]?.axis, "obstacle");
  assert.equal(checked.errors[0]?.location?.filmTime, 2);
  assert.equal(checked.errors[1], lost);
});
