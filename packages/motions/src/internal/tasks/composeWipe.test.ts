import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanReach,
  IAutoMovieMotionHumanWipe,
} from "@automovie/interface";

import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import type { IWipeStroke } from "./IWipeStroke";
import { composeWipe } from "./composeWipe";

describe("composeWipe", (): void => {
  test("A wipe retains the completed contact and cues when its withdrawal is refused", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const measure: IAutoMovieMotionHumanBody["measure"] = body.measure;
    const params: IAutoMovieMotionHumanWipe.IParams = {
      on: {
        kind: "point",
        frame: "world",
        at: { x: -0.15, y: measure.shoulderHeight - measure.upperArm - 0.225, z: 0.4 },
      },
      hand: "right",
      count: 1,
    };
    const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanWipe.IParams> =
      motionActionContext(body, params);
    const phases: IAutoMovieMotionHumanPhases<string> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "reach", length: 0.5, event: false },
        { name: "strokeStart", length: 1 },
        { name: "strokeEnd", length: 0.5 },
      ],
    }));
    const spans: IAutoMovieMotionHumanReach.ITracedGoal["span"][] = [];
    const result: ReturnType<typeof composeWipe> = composeWipe(context, {
      side: "right",
      phases,
      base: AutoMovieMotionHumanBase.entered(context, { phases }),
      traced: prepareHumanPart({}),
      support: { kind: "ground" },
      defaults: [],
      warnings: [],
      transport({ span, part }: IAutoMovieMotionHumanReach.ITracedGoal): ReturnType<IWipeStroke["transport"]> {
        spans.push(span);
        if (span.start === 0)
          return { success: true, value: prepareHumanPart({ ...part, events: [{ name: "approached", time: span.end }] }) };
        return {
          ...refuseHumanMotion({
            kind: "reach",
            axis: "withdrawal",
            value: "rightArm",
            reason: "the return from the surface is obstructed",
            fix: "clear the return path",
          }),
          value: part,
        };
      },
    });
    assert.ok(!result.success && result.value !== null);
    assert.equal(readMotionFinding(result).axis, "withdrawal");
    const plan: IAutoMovieMotionHumanPrepared = result.value;
    const start: IAutoMovieMotionEvent | undefined = plan.events.find(
      (event: IAutoMovieMotionEvent): boolean => event.name === "strokeStart",
    );
    const end: IAutoMovieMotionEvent | undefined = plan.events.find(
      (event: IAutoMovieMotionEvent): boolean => event.name === "strokeEnd",
    );
    assert.ok(start !== undefined && end !== undefined && start.time < end.time && end.time < plan.end);
    assert.ok(plan.contacts.some(({ kind, part, start: opens, end: closes }: IAutoMovieMotionHumanPreparedPart["contacts"][number]): boolean =>
      kind === "plant" && part === "rightHand" &&
      nclose(opens * plan.end, start.time) && nclose(closes * plan.end, end.time),
    ));
    assert.deepEqual(spans.map((span: IAutoMovieMotionHumanReach.ITracedGoal["span"]): readonly number[] =>
      [span.start, span.end]), [[0, start.time], [end.time, plan.end]]);
    assert.ok(plan.events.some((event: IAutoMovieMotionEvent): boolean => event.name === "approached"));
  });
});
