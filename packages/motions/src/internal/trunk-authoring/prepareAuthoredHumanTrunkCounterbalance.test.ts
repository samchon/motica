import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanEvaluator } from "../../perform/AutoMovieMotionHumanEvaluator";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareAuthoredHumanTrunkBow } from "./prepareAuthoredHumanTrunkBow";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareAuthoredHumanTrunkCounterbalance } from "./prepareAuthoredHumanTrunkCounterbalance";

describe("prepareAuthoredHumanTrunkCounterbalance", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(context, {
    approach: 0.5,
    hold: 0.4,
    release: 0.5,
  }));

  test("emits no tracks when the stance at the target instant is already balanced over the feet", () => {
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(prepareAuthoredHumanTrunkCounterbalance(context, {
      phases,
      start: "start",
      time: "contact",
      end: "end",
    }));
    assert.deepEqual(part.tracks, []);
    assert.deepEqual(part.defaults, []);
    assert.deepEqual(part.events, []);
  });

  test("shifts the hips backward at peak extension under a forward bow and returns at window ends", () => {
    const bow: IAutoMovieMotionHumanPreparedPart = requireMotionValue(prepareAuthoredHumanTrunkBow(context, {
      phases,
      start: "start",
      end: "end",
      angle: 55,
    }));
    const underBow = AutoMovieMotionHumanAuthoring.over(context, [bow]);
    const counter: IAutoMovieMotionHumanPreparedPart = requireMotionValue(prepareAuthoredHumanTrunkCounterbalance(underBow, {
      phases,
      start: "start",
      time: "contact",
      end: "end",
    }));
    assert.ok(counter.tracks.length > 0);

    const bowedOnly = AutoMovieMotionHumanEvaluator.prepareRead(
      body,
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: prepareHumanPart({}),
        parts: [bow],
      })),
    );
    const balanced = AutoMovieMotionHumanEvaluator.prepareRead(
      body,
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: prepareHumanPart({}),
        parts: [bow, counter],
      })),
    );

    const contact: number = phases.time("contact");
    assert.ok(
      balanced(contact, [], undefined, entry).root.z <
        bowedOnly(contact, [], undefined, entry).root.z - 0.01,
    );
    assert.ok(nclose(balanced(0, [], undefined, entry).root.z, entry.root.z, 1e-9));
    assert.ok(
      nclose(balanced(phases.end, [], undefined, entry).root.z, entry.root.z, 1e-9),
    );
  });
});
