import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanBody, IAutoMovieMotionHumanPhases, IAutoMovieMotionHumanPreparedPart } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareAuthoredHumanPhaseSequenceResult } from "../phase-clock/prepareAuthoredHumanPhaseSequenceResult";
import { turned } from "./turned";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");

describe("turned", (): void => {
  test("refuses an unplanted foot and emits a world leg track for a planted foot pivot", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const standing: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
    const phases: IAutoMovieMotionHumanPhases<"start" | "turn" | "end"> = requireMotionValue(prepareAuthoredHumanPhaseSequenceResult(standing, {
      phases: [{ name: "turn", length: 0.6, fixed: true, event: false }],
    }));
    const unplanted: IAutoMovieMotionHumanActionContext = {
      ...standing,
      entry: {
        ...standing.entry,
        feet: {
          ...standing.entry.feet,
          left: { ...standing.entry.feet.left, planted: false },
        },
      },
    };
    const refused: IAutoMovieMotionError = readMotionFinding(turned(
          unplanted,
          {
            phases,
            side: "left",
            point: "ball",
            start: "start",
            end: "end",
            angle: 30,
          },
          {
            command: "pivot",
            axis: "heading",
            stops: [0, 0.6],
            turn: (t: number): number => 50 * t,
          },
        ));
    assert.deepEqual([refused.kind, refused.axis, refused.value], ["base", "side", "left"]);

    // Planted left foot turning 45 degrees about the ball emits a leftLeg limb track.
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(turned(
      standing,
      {
        phases,
        side: "left",
        point: "ball",
        start: "start",
        end: "end",
        angle: 45,
      },
      {
        command: "pivot",
        axis: "heading",
        stops: [0, 0.6],
        turn: (t: number): number => (45 * t) / 0.6,
      },
    ));
    assert.equal(part.tracks.length, 1);
    assert.equal(part.tracks[0]!.type, "limb");
    if (part.tracks[0]!.type === "limb") {
      assert.equal(part.tracks[0]!.limb, "leftLeg");
      assert.equal(part.tracks[0]!.start, 0);
      assert.equal(part.tracks[0]!.end, 0.6);
    }
  });
});
