import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { keepStepMediumPlan } from "./keepStepMediumPlan";
import { walkWalking } from "../locomotion/walkWalking";
import { prepareStepMedium } from "./prepareStepMedium";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("prepareStepMedium", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context = motionActionContext(body, {});
  const baseGait = walkWalking(0.25);

  test("returns unchanged gait and identity apply when media is empty or travel distance is zero", () => {
    const empty: ReturnType<NonNullable<ReturnType<typeof prepareStepMedium>["value"]>> = requireMotionValue(prepareStepMedium(context, []))(
      baseGait,
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 2 },
    );
    assert.equal(empty.gait, baseGait);
    assert.equal(empty.apply, keepStepMediumPlan);

    const zeroDist: ReturnType<NonNullable<ReturnType<typeof prepareStepMedium>["value"]>> = requireMotionValue(prepareStepMedium(context, [{ type: "sand", depth: 0.05 }]))(
      baseGait,
      { x: 1, y: 0, z: 1 },
      { x: 1, y: 0, z: 1 },
    );
    assert.equal(zeroDist.gait, baseGait);
    assert.equal(zeroDist.apply, keepStepMediumPlan);
  });

  test("scales Froude number by sand terrain factor (1 / 2.1), raises swing lift by sink depth, and leans into headwind", () => {
    const sandAndWind: ReturnType<NonNullable<ReturnType<typeof prepareStepMedium>["value"]>> = requireMotionValue(prepareStepMedium(context, [
      { type: "sand", depth: 0.05 },
      { type: "wind", velocity: { x: 0, y: 0, z: -12 } },
    ]))(baseGait, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 4 });

    // pace = 1 / sqrt(2.1) => froude = 0.25 / 2.1.
    assert.ok(nclose(sandAndWind.gait.froude, 0.25 / 2.1, 1e-12));
    assert.ok(
      nclose(
        sandAndWind.gait.lift,
        baseGait.lift + 0.05 / body.measure.hipHeight,
        1e-12,
      ),
    );
    assert.ok((sandAndWind.gait.toeClearance ?? 0) > 0.05);

    const plan: IAutoMovieMotionHumanActionPlan = {
      end: 2,
      events: [{ name: "leftHeelStrike1", time: 0.5 }],
      contacts: [],
      posture: () => context.entry.posture,
    };
    const leaned = sandAndWind.apply(plan);
    // Walking +Z into a -Z headwind pitches the trunk forward (> entry pitch) at mid-plan and 0 at ends.
    assert.ok(leaned.posture(1).pitch > context.entry.posture.pitch + 0.5);
    assert.ok(nclose(leaned.posture(0).pitch, context.entry.posture.pitch, 1e-12));
    assert.ok(nclose(leaned.posture(2).pitch, context.entry.posture.pitch, 1e-12));
  });

  test("refuses out-of-range depths and unsupported friction bounds", () => {
    const invalid: ReturnType<typeof prepareStepMedium> = prepareStepMedium(context, [
      { type: "ice", depth: 0.01 },
      { type: "sand", depth: 0.02, friction: 0.4 },
    ]);
    assert.equal(invalid.success, false);
    assert.equal(invalid.value, null);
    assert.deepEqual(invalid.errors.map(({ axis, value }) => [axis, value]), [
      ["medium.depth", 0.01],
      ["medium.friction", 0.4],
    ]);
  });
});
