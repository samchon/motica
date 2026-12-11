import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanGrip,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { gripDuration } from "./gripDuration";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");

describe("gripDuration", () => {
  test("returns the mechanism-specific drive durations for press, turn, slide, and swing", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const cases: readonly {
      readonly mechanism: IAutoMovieMotionHumanGrip.IMechanism;
      readonly expected: number;
    }[] = [
      { mechanism: { type: "press", travel: 0.01 }, expected: 0.3 },
      { mechanism: { type: "turn", angle: 90 }, expected: 0.5 },
      { mechanism: { type: "slide", travel: 0.2 }, expected: 0.5 },
      { mechanism: { type: "swing", angle: 75 }, expected: 0.8 },
    ];
    for (const item of cases) {
      assert.equal(
        gripDuration(context, { mechanism: item.mechanism }),
        item.expected,
        item.mechanism.type,
      );
    }
    assert.equal(
      gripDuration(context, { mechanism: { type: "turn", angle: 15 } }),
      gripDuration(context, { mechanism: { type: "turn", angle: 180 } }),
    );
  });

  test("honors an occurrence default override for the matched mechanism only", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const overridden: IAutoMovieMotionHumanActionContext =
      AutoMovieMotionHumanAuthoring.over(context, [
        requireMotionValue(AutoMovieMotionHumanDefaults.override(context, {
          overrides: [
            {
              key: "drive.swing",
              value: 1.25,
              citation: "Unit test fixture 2026",
            },
          ],
        })),
      ]);
    assert.equal(
      gripDuration(overridden, { mechanism: { type: "swing", angle: 90 } }),
      1.25,
    );
    assert.equal(
      gripDuration(overridden, { mechanism: { type: "press" } }),
      0.3,
    );
  });
});
