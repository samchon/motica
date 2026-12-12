import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedTrack,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanEvaluator } from "../../perform/AutoMovieMotionHumanEvaluator";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import type { IAuthoredHumanTrunkLean } from "./IAuthoredHumanTrunkLean";
import { prepareHumanTrunkStatedLean } from "./prepareHumanTrunkStatedLean";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("prepareHumanTrunkStatedLean", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  const phases: NonNullable<ReturnType<typeof AutoMovieMotionHumanPhases.of<never>>["value"]> = requireMotionValue(AutoMovieMotionHumanPhases.of(context, {
    approach: 0.4,
    hold: 0.4,
    release: 0.4,
  }));

  function props(angle: number): IAuthoredHumanTrunkLean {
    return {
      toward: { type: "heading", azimuth: 0 },
      angle,
      share: "hips",
      shift: 0.04,
      weights: { lumbar: 0.28, thoracic: 0.08, cervical: 0 },
      influence: { start: 0, end: phases.end, rise: 0.4, fall: 0.4, peak: 1 },
      ankle: {
        left: { minimum: -20, maximum: 20 },
        right: { minimum: -20, maximum: 20 },
      },
    };
  }

  test("builds posture change tracks that reach full forward pitch and shift on the hold plateau", () => {
    const tracks: readonly IAutoMovieMotionHumanPreparedTrack[] =
      requireMotionValue(prepareHumanTrunkStatedLean(context, props(12)));
    assert.ok(tracks.length > 0);
    const read = AutoMovieMotionHumanEvaluator.prepareRead(
      body,
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: prepareHumanPart({}),
        parts: [prepareHumanPart({ tracks })],
      })),
    );
    const mid = read(0.6, [], undefined, entry);
    const restHips = body.rest[AutoMovieEngineBoneIndex.hips]!;
    const hipsOf = (p: IAutoMovieMotionHumanPosture) =>
      AutoMovieEngineVector3.add(
        p.root,
        AutoMovieEngineQuaternion.rotateVector(humanPostureHeading(p), restHips),
      );
    assert.ok(nclose(mid.pitch - entry.pitch, 12, 1e-6));
    assert.ok(nclose(hipsOf(mid).z - hipsOf(entry).z, 0.04, 1e-3));
    assert.ok(nclose(read(0, [], undefined, entry).pitch, entry.pitch, 1e-9));
  });

  test("refuses a stated lean whose peak exceeds the joint room at window opening", () => {
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(
      prepareHumanTrunkStatedLean(context, { ...props(30), share: "ankles" }),
    );
    assert.equal(finding.axis, "angle");
  });
});
