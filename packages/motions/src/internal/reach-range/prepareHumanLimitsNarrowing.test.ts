import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanLimits } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { prepareHumanLimitsNarrowing } from "./prepareHumanLimitsNarrowing";
import { readHumanLimits } from "./readHumanLimits";

describe("prepareHumanLimitsNarrowing", async () => {
  const body = await humanFixtureBody("m-average");
  const baseContext = motionActionContext(body, {});
  const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "lead" | "open" | "close"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(baseContext, {
    phases: [
      { name: "lead", length: 0.25, fixed: true, event: false },
      { name: "open", length: 1.25, fixed: true },
      { name: "close", length: 0.5, fixed: true },
    ],
  }));

  test("admits a timed narrowing inside the body's joint range", async () => {
    const body = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {});
    const kneeOwn: IAutoMovieMotionHumanLimits.IJoint =
      readHumanLimits(context).joints.leftLowerLeg!;
    const narrowed: IAutoMovieMotionHumanLimits.IJoint = {
      flexion: {
        minimum: Math.max(kneeOwn.flexion.minimum, 0),
        maximum: Math.min(kneeOwn.flexion.maximum, 60),
      },
      abduction: { ...kneeOwn.abduction },
      twist: { ...kneeOwn.twist },
    };
    const result: ReturnType<typeof prepareHumanLimitsNarrowing> = prepareHumanLimitsNarrowing(context, {
      phases,
      start: "open",
      end: "close",
      joints: { leftLowerLeg: narrowed },
    });
    assert.ok(result.success);
    const part: typeof result.value = result.value;
    assert.equal(part.limits.length, 1);
    assert.equal(part.limits[0]!.start, 0.25);
    assert.equal(part.limits[0]!.end, 1.5);
    assert.deepEqual(part.limits[0]!.joints, { leftLowerLeg: narrowed });
  });

  test("refuses a closing instant earlier than the opening instant", async () => {
    const body = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {});
    const reversed: ReturnType<typeof prepareHumanLimitsNarrowing> =
      prepareHumanLimitsNarrowing(context, {
          phases,
          start: "close",
          end: "open",
          joints: {},
        });
    assert.ok(!reversed.success);
    assert.equal(reversed.value, null);
    assert.equal(reversed.errors[0]!.axis, "to");
  });

  test("refuses an empty range or a range wider than the body's own constraint", async () => {
    const body = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {});
    const kneeOwn: IAutoMovieMotionHumanLimits.IJoint =
      readHumanLimits(context).joints.leftLowerLeg!;
    const empty: ReturnType<typeof prepareHumanLimitsNarrowing> =
      prepareHumanLimitsNarrowing(context, {
          phases,
          start: "open",
          end: "close",
          joints: {
            leftLowerLeg: {
              ...kneeOwn,
              flexion: { minimum: 45, maximum: 20 },
            },
          },
        });
    assert.ok(!empty.success);
    assert.equal(empty.value, null);
    assert.equal(empty.errors[0]!.axis, "joints.leftLowerLeg.flexion");

    const widened: ReturnType<typeof prepareHumanLimitsNarrowing> =
      prepareHumanLimitsNarrowing(context, {
          phases,
          start: "open",
          end: "close",
          joints: {
            leftLowerLeg: {
              ...kneeOwn,
              flexion: {
                minimum: kneeOwn.flexion.minimum,
                maximum: kneeOwn.flexion.maximum + 5,
              },
            },
          },
        });
    assert.ok(!widened.success);
    assert.equal(widened.value, null);
    assert.equal(widened.errors[0]!.axis, "joints.leftLowerLeg.flexion");
  });
});
