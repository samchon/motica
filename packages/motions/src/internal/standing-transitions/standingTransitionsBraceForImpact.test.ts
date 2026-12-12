import { requireMotionValue } from "../test/motions/requireMotionValue";
import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody, IAutoMovieMotionHumanPrepared } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { standingTransitionCueSeconds as second } from "../test/motions/everyday/standingTransitionCueSeconds";
import { everydayBrace } from "../everyday/everydayBrace";
import { standingTransitionsBraceForImpact } from "./standingTransitionsBraceForImpact";

describe("standingTransitionsBraceForImpact", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const entry = motionActionContext(body, {});
  const braced: IAutoMovieMotionHumanPrepared = requireMotionValue(standingTransitionsBraceForImpact(entry));

  test("braces as the impact brace: set at half a second, done at one and a half", () => {
    const impact: IAutoMovieMotionHumanPrepared = requireMotionValue(everydayBrace({ ...entry, params: { kind: "impact" } }));
    assert.ok(nclose(second(braced, "set"), second(impact, "set")));
    assert.ok(nclose(second(braced, "set"), 0.5));
    assert.ok(nclose(braced.end, 1.5));
  });

  test("lets a stand interrupt only over its first second", () => {
    assert.deepEqual(braced.interrupts.stand?.[0]?.window, { start: 0, end: 1 });
  });
});
