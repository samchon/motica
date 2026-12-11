import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody, IAutoMovieMotionHumanHeadTilt } from "@automovie/interface";

import { requireMotionValue } from "../test/motions/requireMotionValue";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { everydayHeadTilt } from "./everydayHeadTilt";

describe("everydayHeadTilt", (): void => {
  test("lasts the authored seconds, 0.9 when absent, as an overlay", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    for (const [params, seconds] of [
      [{ degrees: 12 }, 0.9],
      [{ degrees: -20, duration: 1.5 }, 1.5],
    ] as const) {
      const motion: NonNullable<ReturnType<typeof everydayHeadTilt>["value"]> =
        requireMotionValue(everydayHeadTilt(motionActionContext<IAutoMovieMotionHumanHeadTilt>(body, params)));
      assert.equal(motion.overlay, true);
      assert.ok(nclose(motion.end, seconds), `${motion.end}`);
    }
  });

  test("refuses a tilt beyond 20 degrees and a stroke shorter than 0.6 s on their axes", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    for (const [params, axis] of [
      [{ degrees: 21 }, "degrees"],
      [{ degrees: -25 }, "degrees"],
      [{ degrees: 5, duration: 0.5 }, "seconds"],
    ] as const) {
      const result: ReturnType<typeof everydayHeadTilt> =
        everydayHeadTilt(motionActionContext<IAutoMovieMotionHumanHeadTilt>(body, params));
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.equal(result.errors[0]?.axis, axis);
    }
  });
});
