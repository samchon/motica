import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { nclose } from "@automovie/config";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanGesture,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { AutoMovieMotionHumanGesture } from "../../../authoring/AutoMovieMotionHumanGesture";
import { delayedHumanInput } from "../../test/motions/delayedHumanInput";
import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";

type Phases = IAutoMovieMotionHumanPhases<IAutoMovieMotionHumanGesture.Instant>;

/**
 * @evidence contracts/development/common.md#meaningful-documentation The stop palm keeps its stroke and authored hold when bounded hand travel asks for more time.
 * @evidence contracts/development/testing.md#behavioral-verification The public preparation is read with and without manner variation, at two replan scales and two authored efforts.
 * @evidence contracts/development/testing.md#independent-expectations The nominal stroke is seven eighths of a 0.4 s beat. The sudden Effort keeps seven tenths of that span, and the authored hold stays 0.23 s.
 */
test("retimes the stop-palm transports while preserving its expressive stroke", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const varied: IAutoMovieMotionHumanGesture.IParams = {
    kind: "stopPalm",
    hand: "right",
    hold: 0.23,
    manner: { variation: 1, consistency: 0 },
  };
  const unvaried: IAutoMovieMotionHumanGesture.IParams = {
    ...varied,
    manner: { variation: 0 },
  };
  const planned = (params: IAutoMovieMotionHumanGesture.IParams, tempo: number): Phases =>
    requireMotionValue(AutoMovieMotionHumanGesture.prepareStroke(
      motionActionContext(body, params, { seed: "halt", tempo }),
      params,
    )).phases;
  const natural: Phases = planned(varied, 1);
  const replanned: Phases = planned(varied, 1.35);
  const baseline: Phases = planned(unvaried, 1);
  const sudden: Phases = planned({ ...varied, effort: { time: 1 } }, 1.35);

  assert.ok(replanned.time("strokeStart") > natural.time("strokeStart"));
  assert.ok(replanned.end - replanned.time("retract") > natural.end - natural.time("retract"));
  for (const phases of [natural, replanned, baseline])
    assert.ok(nclose(strokeLength(phases), 0.35, 1e-12));
  assert.ok(nclose(strokeLength(sudden), 0.245, 1e-12));
  for (const phases of [natural, replanned, baseline, sudden])
    assert.ok(nclose(phases.time("retract") - phases.time("strokeEnd"), 0.23, 1e-12));
});

function strokeLength(phases: Phases): number {
  return phases.time("strokeEnd") - phases.time("strokeStart");
}

test("refuses a gesture when the delayed starting posture is absent", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const params: IAutoMovieMotionHumanGesture.IParams = { kind: "stopPalm", hand: "right" };
  const result: ReturnType<typeof AutoMovieMotionHumanGesture.prepareStroke> =
    AutoMovieMotionHumanGesture.prepareStroke(
      delayedHumanInput(motionActionContext(body, params), 1.75), params,
    );
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors[0]!.axis, "carrier.handle");
  assert.equal(result.errors[0]!.location?.filmTime, 1.75);
  assert.equal(result.warnings?.[0]?.axis, "rail.stop");
});
