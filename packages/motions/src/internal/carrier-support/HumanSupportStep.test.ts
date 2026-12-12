import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanSurface,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { HumanSupportStep } from "./HumanSupportStep";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** A step cannot assign a plant on a tread that lacks its opening pose. */
test("declines the step before scheduling footfalls from a missing opening surface", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const frame: IAutoMovieRigidTransform = {
    position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 },
  };
  const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSurface.ISupportStepParams> =
    motionActionContext(body, { to: { x: 0, y: 0, z: 1 }, from: "cart" }, {
      offset: 3,
      props: [{
        subject: "cart", frame, points: {},
        affordances: [{
          id: "tread", kind: "surface", extent: null,
          frame: { translation: frame.position, rotation: frame.rotation, scale: { x: 1, y: 1, z: 1 } },
        }],
      }],
    });
  const missing: IAutoMovieMotionError = toHumanMotionError({
    kind: "affordance", axis: "tread", value: "cart",
    reason: "the tread has no pose", fix: "attach the tread",
  }, 3, frame.position);
  const step: ReturnType<typeof HumanSupportStep> = HumanSupportStep({
    ...context,
    prop: (subject: string): IAutoMovieMotionHumanPropReader => ({
      ...context.prop(subject),
      prepareSite: (): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>> =>
        (): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> =>
          ({ success: false, value: null, errors: [missing] }),
    }),
  });
  assert.equal(step.success, false);
  assert.equal(step.value, null);
  assert.deepEqual(step.errors, [missing]);
});

/** A named but absent tread cannot supply either end of a support transfer. */
for (const end of ["from", "onto"] as const)
  test(`declines a step with a missing ${end} support at entry`, async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSurface.ISupportStepParams> =
      motionActionContext(body, { to: { x: 0, y: 0, z: 1 }, [end]: "tread" }, { offset: 4 });
    const step: ReturnType<typeof HumanSupportStep> = HumanSupportStep(context);
    assert.equal(step.success, false);
    assert.equal(step.value, null);
    const finding: IAutoMovieMotionError = readMotionFinding(step);
    assert.deepEqual(
      [finding.kind, finding.axis, finding.value, finding.location?.filmTime],
      ["affordance", "prop", "tread", 4],
    );
  });
