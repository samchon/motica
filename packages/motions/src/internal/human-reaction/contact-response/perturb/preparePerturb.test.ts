import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineMotionTrajectory } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerturb,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { toHumanMotionError } from "../../../human-refusal-diagnostics/toHumanMotionError";
import { humanFixtureBody } from "../../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../../test/motions/motionActionContext";
import { preparePerturb } from "./preparePerturb";

/** A missing deck sample cannot supply the support velocity of a response. */
test("declines a perturbation before choosing a response on an unmeasured deck", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const frame: IAutoMovieRigidTransform = {
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
  };
  const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPerturb.IParams> =
    motionActionContext(body, {}, { offset: 2, props: [{ subject: "cart", frame, points: {} }] });
  const missing: number = context.entry.time + AutoMovieEngineMotionTrajectory.integrateMotionTrajectoryStep();
  const finding: IAutoMovieMotionError = toHumanMotionError({
    kind: "affordance", axis: "deck", value: "cart",
    reason: "the deck is missing from the next pose",
    fix: "keep the deck attached",
  }, missing, frame.position);
  const planned: ReturnType<typeof preparePerturb> = preparePerturb({
    ...context,
    entry: {
      ...context.entry,
      supports: [{
        part: "leftFoot", kind: "plant",
        support: { kind: "prop", subject: "cart", point: "deck" },
      }],
    },
    prop: (subject: string): IAutoMovieMotionHumanPropReader => ({
      ...context.prop(subject),
      prepareSite: (): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>> =>
        (t: number): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> =>
          t === missing ? { success: false, value: null, errors: [finding] } : { success: true, value: frame },
    }),
  });
  assert.equal(planned.success, false);
  assert.equal(planned.value, null);
  assert.deepEqual(planned.errors, [finding]);
});
