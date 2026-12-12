import type { IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionHumanPreparedTrack } from "@automovie/interface";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareAuthoredHumanPhaseSequenceResult } from "../phase-clock/prepareAuthoredHumanPhaseSequenceResult";
import { prepareReadPreparedVector } from "../prepared-track-sampling/prepareReadPreparedVector";
import { prepareHumanLookTilt } from "./prepareHumanLookTilt";

describe("prepareHumanLookTilt", (): void => {
  test("splits cervical lateral roll across neck and head with opposite signs for right vs left and records range variations", async (): Promise<void> => {
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(await humanFixtureBody("m-average"), {});
    const phases: NonNullable<ReturnType<typeof prepareAuthoredHumanPhaseSequenceResult>["value"]> = requireMotionValue(prepareAuthoredHumanPhaseSequenceResult(context, {
      phases: [{ name: "hold", length: 1 }],
    }));

    const rightTilt: IAutoMovieMotionHumanPreparedPart = requireMotionValue(prepareHumanLookTilt(context, {
      phases,
      start: "start",
      end: "end",
      rise: 0.2,
      fall: 0.2,
      toward: "right",
      roll: 15,
    }));
    const leftTilt: IAutoMovieMotionHumanPreparedPart = requireMotionValue(prepareHumanLookTilt(context, {
      phases,
      start: "start",
      end: "end",
      rise: 0.2,
      fall: 0.2,
      toward: "left",
      roll: 15,
    }));

    assert.deepEqual(rightTilt.variations, []);
    function totalRollAt(part: typeof rightTilt, t: number): number {
      return (part.tracks ?? []).reduce((sum: number, track: IAutoMovieMotionHumanPreparedTrack): number => {
        if (track.type !== "joint") return sum;
        return sum + prepareReadPreparedVector(track.angles)(t).y;
      }, 0);
    }
    assert.ok(Math.abs(totalRollAt(rightTilt, 0.5) - 15) <= 1e-9);
    assert.ok(Math.abs(totalRollAt(leftTilt, 0.5) - -15) <= 1e-9);

    const varied: IAutoMovieMotionHumanPreparedPart = requireMotionValue(prepareHumanLookTilt(context, {
      phases,
      start: "start",
      end: "end",
      rise: 0.2,
      fall: 0.2,
      toward: "right",
      roll: {
        key: "look.tilt",
        novice: 8,
        elite: 12,
        unit: "degrees",
        axis: "path",
        source: { type: "provisional", missing: "test tilt" },
      },
    }));
    assert.equal(varied.variations?.length, 1);
  });
});
