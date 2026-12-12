import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanKneel,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanEvaluator } from "../../perform/AutoMovieMotionHumanEvaluator";
import { everydayKneel } from "./everydayKneel";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("everydayKneel", () => {
  test("keeps the knee bearing window of a balanced half kneel and replays its rise", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const params: IAutoMovieMotionHumanKneel.IParams = {
      kind: "one",
      knee: "right",
      hold: 0.2,
      rise: true,
      balance: { by: "hips", from: { event: "start" }, to: { event: "end" } },
    };
    const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanKneel.IParams> =
      { ...motionActionContext(body, params), settled: true };
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(everydayKneel(context));
    const evaluate: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    function read(t: number): IAutoMovieMotionHumanPosture {
      return evaluate(t, [], undefined, context.entry.posture);
    }
    function time(name: string): number {
      const event = motion.events.find((item) => item.name === name);
      assert.ok(event, name);
      return event.time;
    }
    const landing: number = time("lowering");
    const contact: number = time("kneeContact");
    const release: number = time("kneeOff");
    const step: number = time("stepForward");
    const bearing = motion.contacts.find(
      ({ part, kind }) => part === "rightLowerLeg" && kind === "bear",
    );
    assert.ok(bearing);
    assert.equal(bearing.support.kind, "ground");
    assert.ok(nclose(bearing.start * motion.end, contact));
    assert.ok(nclose(bearing.end * motion.end, release));

    const held: number = (contact + release) / 2;
    const times: readonly number[] = [
      0,
      landing,
      contact,
      held,
      release,
      step,
      motion.end,
    ];
    const forward = times.map(read);
    for (const i of [6, 2, 4, 0, 5, 1, 3, 6])
      assert.deepEqual(read(times[i]!), forward[i]);
  });
});
