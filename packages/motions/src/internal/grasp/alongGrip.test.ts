import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { testAffordance } from "../test/motions/testAffordance";
import { prepareAuthoredHumanPhaseSequenceResult } from "../phase-clock/prepareAuthoredHumanPhaseSequenceResult";
import { alongGrip } from "./alongGrip";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");
const ID = { x: 0, y: 0, z: 0, w: 1 } as const;

describe("alongGrip", () => {
  test("maps numeric shares in [0, 1] linearly across [-length/2, +length/2] and clamps nearest shoulder projection", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const context = motionActionContext(body, {});
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "grab"> = requireMotionValue(prepareAuthoredHumanPhaseSequenceResult(context, {
      phases: [{ name: "grab", length: 1, fixed: true, event: false }],
    }));
    const bar = testAffordance("bar", "handle", { x: 0, y: 1.2, z: 0.3 }, ID, {
      length: 0.8,
    });
    const frame: Parameters<typeof alongGrip>[3] = (): ReturnType<Parameters<typeof alongGrip>[3]> => ({ success: true, value: {
      position: { x: 0, y: 1.2, z: 0.3 },
      rotation: ID,
    } });
    const props = {
      phases,
      side: "left" as const,
      target: { type: "site" as const, entity: "rail", site: "bar" },
      start: "start" as const,
      time: "end" as const,
    };

    assert.ok(nclose(requireMotionValue(alongGrip(context, props, bar, frame, 0, 0)), -0.4, 1e-12));
    assert.ok(nclose(requireMotionValue(alongGrip(context, props, bar, frame, 0, 0.5)), 0, 1e-12));
    assert.ok(nclose(requireMotionValue(alongGrip(context, props, bar, frame, 0, 1)), 0.4, 1e-12));

    // Left shoulder sits at +x > 0, so nearest point along +X bar is positive and clamped to <= 0.4.
    const nearest: number = requireMotionValue(alongGrip(context, props, bar, frame, 0, "nearest"));
    assert.ok(nearest > 0 && nearest <= 0.4);
  });

  test("refuses a bar without positive length or a share outside [0, 1]", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const context = motionActionContext(body, {});
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "grab"> = requireMotionValue(prepareAuthoredHumanPhaseSequenceResult(context, {
      phases: [{ name: "grab", length: 1, fixed: true, event: false }],
    }));
    const frame: Parameters<typeof alongGrip>[3] = (): ReturnType<Parameters<typeof alongGrip>[3]> => ({ success: true, value: {
      position: { x: 0, y: 1.2, z: 0.3 },
      rotation: ID,
    } });
    const props = {
      phases,
      side: "right" as const,
      target: { type: "site" as const, entity: "rail", site: "bar" },
      start: "start" as const,
      time: "end" as const,
    };

    const pointSite = testAffordance("bar", "handle", { x: 0, y: 1.2, z: 0.3 });
    const missingLength: ReturnType<typeof readMotionFinding> = readMotionFinding(alongGrip(context, props, pointSite, frame, 0, 0.5));
    assert.deepEqual([missingLength.kind, missingLength.axis], ["parameter", "along"]);

    const bar = testAffordance("bar", "handle", { x: 0, y: 1.2, z: 0.3 }, ID, {
      length: 0.6,
    });
    for (const share of [-0.01, 1.01]) {
      const result: ReturnType<typeof alongGrip> = alongGrip(context, props, bar, frame, 0, share);
      const error: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
      assert.equal(result.value, null);
      assert.deepEqual([error.kind, error.axis, error.value], ["parameter", "along", share]);
    }
  });
});
