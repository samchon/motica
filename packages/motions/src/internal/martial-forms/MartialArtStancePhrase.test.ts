import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanMartialArt,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { preparePaceHumanMotion } from "../action-placement/preparePaceHumanMotion";
import { MartialArtStancePhrase } from "./MartialArtStancePhrase";

describe("MartialArtStancePhrase", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");

  test("authors planted rear foot, stepping lead foot, lowered mid-phrase stance, and clean return to entry", () => {
    const context = motionActionContext<IAutoMovieMotionHumanMartialArt.IParams>(body, {
      kind: "karateStanceTransfer",
      lead: "left",
    });
    const { motion } = preparePaceHumanMotion((
      paced: IAutoMovieMotionHumanActionContext,
    ): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, IAutoMovieMotionHumanActionPlan | null> => {
      const phrase: ReturnType<typeof MartialArtStancePhrase> = MartialArtStancePhrase(
        { ...paced, params: context.params },
        "karateStanceTransfer",
        0.8,
        { tempo: paced.tempo ?? 1, hold: 1, extent: 1, curvature: 0, bend: 0, step: 0, swing: 0 },
      );
      return phrase.success
        ? { ...phrase, value: phrase.value.plan }
        : { ...phrase, value: phrase.value?.plan ?? null };
    })(context);
    const plan: IAutoMovieMotionHumanActionPlan = requireMotionValue(motion);

    assert.ok(plan.end > 1.5);
    assert.equal(plan.contacts.length, 2);
    const rearContact = plan.contacts.find((c) => c.part === "rightFoot")!;
    const leadContact = plan.contacts.find((c) => c.part === "leftFoot")!;
    assert.equal(rearContact.start, 0);
    assert.equal(rearContact.end, 1);
    assert.ok(leadContact.start > 0 && leadContact.end < 1);

    const start = plan.posture(0);
    const mid = plan.posture(plan.end / 2);
    const end = plan.posture(plan.end);
    assert.ok(vclose(start.root, context.entry.posture.root, 1e-6));
    assert.ok(vclose(end.root, context.entry.posture.root, 1e-6));
    assert.ok(mid.root.y < start.root.y - 0.02);
    assert.ok(nclose(plan.posture(plan.end / 2).root.y, mid.root.y, 1e-12));
  });
});
