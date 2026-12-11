import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody, IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanPhases } from "@automovie/interface";

import { humanFixtureBody } from "../../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../../test/motions/motionActionContext";
import { requireMotionValue } from "../../../test/motions/requireMotionValue";

import { AutoMovieMotionHumanPhases } from "../../../../authoring/AutoMovieMotionHumanPhases";
import type { IKey } from "./IKey";
import { admitKeys } from "./admitKeys";

interface ISequenceFixture {
  context: IAutoMovieMotionHumanActionContext;
  phases: IAutoMovieMotionHumanPhases<string>;
}

async function fixture(): Promise<ISequenceFixture> {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {}, { base: { kind: "standing" } });
  const phases: IAutoMovieMotionHumanPhases<string> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult<string>(context, {
    phases: [
      { name: "reach", length: 0.5, fixed: true },
      { name: "press", length: 0.5, fixed: true },
      { name: "lift", length: 0.5, fixed: true },
    ],
  }));
  return { context, phases };
}

describe("admitKeys", (): void => {
  test("keeps keys at increasing phase seconds with their stop and event", async (): Promise<void> => {
    const { context, phases }: ISequenceFixture = await fixture();
    const keys: readonly IKey[] = requireMotionValue(admitKeys(
      context,
      { phases, side: "right", keys: [{ time: "press", digits: [] }, { time: "lift", digits: [], stop: true, event: "up" }] },
      [],
      0,
      phases.end,
    ));
    assert.deepEqual(keys, [
      { time: phases.time("press"), stop: false, digits: [] },
      { time: phases.time("lift"), stop: true, digits: [], event: "up" },
    ]);
  });

  test("refuses a key out of order or before the start, and a return not after the last key", async (): Promise<void> => {
    const { context, phases }: ISequenceFixture = await fixture();
    const backward: ReturnType<typeof admitKeys> = admitKeys(context, { phases, side: "right", keys: [{ time: "lift", digits: [] }, { time: "press", digits: [] }] }, [], 0, undefined);
    assert.ok(!backward.success);
    assert.equal(backward.errors[0]?.path, "keys[1].time");
    const early: ReturnType<typeof admitKeys> = admitKeys(context, { phases, side: "right", keys: [{ time: "press", digits: [] }] }, [], phases.time("lift"), undefined);
    assert.ok(!early.success);
    assert.equal(early.errors[0]?.path, "keys[0].time");
    const back: ReturnType<typeof admitKeys> = admitKeys(context, { phases, side: "right", keys: [{ time: "lift", digits: [] }] }, [], 0, phases.time("press"));
    assert.ok(!back.success);
    assert.equal(back.errors[0]?.path, "back");
  });
});
