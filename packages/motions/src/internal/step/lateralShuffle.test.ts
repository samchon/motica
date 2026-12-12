import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanStep,
  IAutoMovieVector3,
} from "@automovie/interface";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { stepLocomote } from "./stepLocomote";
import { stepMeasureLocomote } from "./stepMeasureLocomote";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";

test("alternates shuffle landings and preserves the final stance separation", async () => {
  const { context, route, target } = await shuffle();
  const { left, right } = context.entry.feet;
  const measure: NonNullable<ReturnType<typeof stepMeasureLocomote>["value"]> = requireMotionValue(stepMeasureLocomote(context, route));
  const [near, far] = left.ankle.x > right.ankle.x ? ["left", "right"] : ["right", "left"];
  assert.ok(measure.footfalls.length >= 2);
  measure.footfalls.forEach(({ side }, i) => assert.equal(side, i % 2 === 0 ? near : far));
  const leading = measure.footfalls.at(-2)!.point.x;
  const following = measure.footfalls.at(-1)!.point.x;
  assert.ok(nclose((leading + following) / 2, target.x, 1e-9));
  assert.ok(nclose(Math.abs(leading - following), Math.abs(left.ankle.x - right.ankle.x), 1e-9));
});

test("places the arrival at the lateral distance divided by the authored speed", async () => {
  const { context, route } = await shuffle();
  const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "slide" | "settle"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "slide", length: 1, fixed: true },
      { name: "settle", length: 0.2, fixed: true },
    ],
  }));
  const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(stepLocomote(context, {
    ...route,
    phases,
    start: "slide",
    end: "settle",
  }));
  const arrival = part.events.find(({ name }) => name === "arrive");
  assert.ok(arrival);
  assert.ok(nclose(arrival.time, 0.86, 1e-9));
});

test("refuses a diagonal shuffle on the path axis", async () => {
  const { context, route, target } = await shuffle();
  const result = stepMeasureLocomote(context, {
    ...route,
    path: [{ ...target, z: target.z + 0.1 }],
  });
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors[0]?.axis, "path");
});

interface IShuffle {
  context: IAutoMovieMotionHumanActionContext;
  route: IAutoMovieMotionHumanStep.IMeasureLocomote;
  target: IAutoMovieVector3;
}

async function shuffle(): Promise<IShuffle> {
  const context = motionActionContext(await humanFixtureBody("m-average"), {});
  const { left, right } = context.entry.feet;
  const target: IAutoMovieVector3 = {
    x: (left.ankle.x + right.ankle.x) / 2 + 0.43,
    y: 0,
    z: (left.ankle.z + right.ankle.z) / 2,
  };
  return {
    context,
    route: {
      mode: "shuffle",
      path: [target],
      speed: 0.5,
    },
    target,
  };
}
